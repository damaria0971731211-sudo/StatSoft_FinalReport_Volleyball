# 模型比較 第 2 步：同一份資料上比 7 種評分做法
# 每份資料（確認性種子 20261218000+k）切成前 6 週訓練、後 2 週測試：
#   只用訓練期資料估評分，再預測測試期每一局的勝負（時間上只用過去預測未來）。
# 做法：
#   S  自報程度（每球得分機率 = logistic(b × 自報平均差)，b 在訓練期估）
#   E  Elo 每球版（起點依自報，K 與起點間距在訓練期以 log loss 選）
#   G  Glicko-1（起點依自報，RD0、c 與起點間距在訓練期選）
#   O  貝氏線上更新（本專題的即時版，先驗參數取自 B1 的訓練期估計）
#   B0 Bradley–Terry 批次，無自報先驗
#   B1 Bradley–Terry 批次＋自報先驗
#   B2 Bradley–Terry 批次＋自報先驗＋球館隨機效果（本專題主模型）
# 指標：與真實實力的 Spearman、測試期 log loss、Brier、命中率；評分另存檔給第 3 步做分隊。
# 用法：REPS=/tmp/mc_reps N=100 CORES=4 Rscript 02_compare.R（每份約 10 秒）
here <- normalizePath(dirname(sub("--file=", "", grep("--file=", commandArgs(FALSE), value = TRUE))))
rdir <- file.path(here, "..", "r-rating-model")
old <- setwd(rdir)
suppressMessages({ source("R/rating_model.R"); source("R/platform_model.R"); source("R/read_platform_sim.R"); source("R/baselines.R") })
setwd(old)
REPS <- Sys.getenv("REPS", "/tmp/mc_reps"); CORES <- as.integer(Sys.getenv("CORES", "4"))
CUTOFF <- as.Date("2026-10-26")  # 開始日 2026-09-14 起第 7 週第一天

brier <- function(y, p) mean((y - p)^2)

one_rep <- function(d) {
  out <- file.path(d, "compare.csv")
  if (file.exists(out)) return("skip")
  ps <- read_platform_sim(d)
  g <- ps$games; g$night <- paste(g$venue, g$date, g$session)
  tr <- g[as.Date(g$date) < CUTOFF, ]; te <- g[as.Date(g$date) >= CUTOFF, ]
  pl <- ps$players
  lev <- setNames(pl$level, pl$player); home <- setNames(pl$home_venue, pl$player)
  truth <- setNames(ps$truth$players$theta_true, ps$truth$players$player)
  ya <- as.numeric(te$score_a > te$score_b)
  res <- list(); rat <- list()

  # 給定每位球員的評分（logit 每球尺度）算測試期預測
  pred_bt <- function(th, delta = 0) {
    sapply(seq_len(nrow(te)), function(i) {
      a <- split_team(te$team_a[i]); b <- split_team(te$team_b[i])
      eta <- mean(th[a]) - mean(th[b]) + delta * (length(a) - length(b))
      set_win_prob(plogis(eta), te$target[i])
    })
  }
  add <- function(m, th_all, p) {
    ids <- names(truth)[names(truth) %in% names(th_all)]
    res[[m]] <<- data.frame(method = m,
      rho = cor(th_all[ids], truth[ids], method = "spearman"),
      logloss = log_loss(ya, p), brier = brier(ya, p), acc = mean((p > 0.5) == ya))
    rat[[m]] <<- data.frame(method = m, player = names(th_all), rating = as.numeric(th_all))
  }

  # S 自報：估 b
  dl <- function(gg) sapply(seq_len(nrow(gg)), function(i)
    mean(lev[split_team(gg$team_a[i])]) - mean(lev[split_team(gg$team_b[i])]))
  x <- dl(tr); N <- tr$score_a + tr$score_b
  b <- optimize(function(b) -sum(tr$score_a * plogis(b * x, log.p = TRUE) +
                                   tr$score_b * plogis(-b * x, log.p = TRUE)), c(0, 3))$minimum
  add("S", lev + 0, pred_bt(b * lev))

  # B0、B1、B2
  pl0 <- pl[, c("player", "home_venue", "level")]
  plA <- pl0; plA$level <- 3
  f0 <- fit_platform_model(tr, plA, use_venue = FALSE)
  f1 <- fit_platform_model(tr, pl0, use_venue = FALSE)
  f2 <- fit_platform_model(tr, pl0, use_venue = TRUE)
  prior_mean <- function(f, plx) {   # 訓練期沒出賽的人用先驗平均
    al <- if (isTRUE(f$use_venue)) setNames(f$venues$alpha, f$venues$venue)[plx$home_venue] else 0
    m <- al + f$beta[1] * (plx$level - 3); m[is.na(m)] <- 0
    setNames(m - mean(m), plx$player)
  }
  full_theta <- function(f, plx) {
    th <- prior_mean(f, plx); th[f$ratings$player] <- f$ratings$theta; th
  }
  for (nm in c("B0", "B1", "B2")) {
    f <- switch(nm, B0 = f0, B1 = f1, B2 = f2); plx <- if (nm == "B0") plA else pl0
    th <- full_theta(f, plx); add(nm, th, pred_bt(th, if (isTRUE(f$use_size)) f$delta else 0))
  }

  # O 線上更新：先驗用 B1 訓練期估出的 sigma、beta
  st <- online_init(pl0, sigma = f1$sigma, beta = as.numeric(f1$beta[1]))
  st <- online_run(st, tr)
  thO <- setNames(st$mu, st$player); add("O", thO, pred_bt(thO))

  # E、G：起點 1500 + s × (自報 − 3)，超參數在訓練期選
  for (m in c("E", "G")) {
    meth <- if (m == "E") "elo_rally" else "glicko"
    ids <- pl$player
    par <- tune_baseline(meth, tr, ids, level = lev, use_level = TRUE)
    stt <- fit_baseline(meth, tr, ids, par, level = lev)
    run <- baseline_run(meth, te, stt$r, K = ifelse(is.na(par$K), 32, par$K),
                        rd0 = ifelse(is.na(par$rd0), 350, par$rd0),
                        c_night = ifelse(is.na(par$c_night), 30, par$c_night),
                        state = stt, update = FALSE)
    add(m, stt$r, run$pred[, "p_set"])
  }
  write.csv(do.call(rbind, res), out, row.names = FALSE)
  write.csv(do.call(rbind, rat), file.path(d, "compare_ratings.csv"), row.names = FALSE)
  "ok"
}

dirs <- sort(Sys.glob(file.path(REPS, "rep*")))
dirs <- dirs[file.exists(file.path(dirs, "done"))]
dirs <- head(dirs, as.integer(Sys.getenv("N", "100")))  # 報告用確認性種子前 100 份
t0 <- Sys.time()
r <- parallel::mclapply(dirs, function(d) tryCatch(one_rep(d), error = function(e) conditionMessage(e)),
                        mc.cores = CORES)
print(table(unlist(r))); print(Sys.time() - t0)
