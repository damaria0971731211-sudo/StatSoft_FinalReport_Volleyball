# =============================================================================
# 基準比較（12/03 檢核點：基準方法）
# 問題：現成的評分系統（Elo、Glicko）能不能取代本專題的貝氏階層模型？
#
# (1) D2 德甲真實比分：沿用 01_bundesliga.R 的切法（每季上半季訓練、預測下半季），
#     基準方法的超參數只用上半季選（逐局先預測再更新，取 log loss 最小）。
# (2) D3 4 館平台模擬：前 6 週訓練、後 2 週預測；另外用全部 8 週的評分和真實實力比排序。
# 評估：預測下一局勝負的 log loss、Brier、命中率；與真實實力的 Spearman（只有模擬有真值）。
# 預測一律「訓練結束時的評分固定不動」，和階層模型的批次估計公平比較。
# =============================================================================
source("R/rating_model.R"); source("R/platform_model.R"); source("R/read_platform_sim.R")
source("R/baselines.R")
PLAT_DIR <- Sys.getenv("PLAT_DIR", "../volley-sim/platform")
methods <- c("elo_set", "elo_rally", "glicko")
score <- function(y, p) data.frame(n = length(y), log_loss = log_loss(y, p),
                                   brier = mean((p - y)^2), accuracy = mean((p > 0.5) == y))

# ---- (1) 德甲 ----------------------------------------------------------------
bl <- read.csv("data/public/bundesliga_sets.csv", stringsAsFactors = FALSE)
bl$night <- paste(bl$league, bl$date)
bl_pred <- list(); bl_par <- list()
for (lg in unique(bl$league)) for (ss in unique(bl$season)) {
  d <- bl[bl$league == lg & bl$season == ss, ]
  cut <- d$date[floor(nrow(d) / 2)]
  tr <- d[d$date <= cut, ]; te <- d[d$date > cut, ]
  ids <- unique(c(tr$team_a, tr$team_b))
  te <- te[te$team_a %in% ids & te$team_b %in% ids, ]
  y <- as.numeric(te$score_a > te$score_b)
  for (m in methods) {
    par <- tune_baseline(m, tr, ids)
    st <- fit_baseline(m, tr, ids, par)
    pr <- baseline_run(m, te, st$r, state = st, update = FALSE)$pred[, "p_set"]
    bl_pred[[length(bl_pred) + 1]] <- data.frame(league = lg, season = ss, method = m, p_set = pr, y = y)
    bl_par[[length(bl_par) + 1]] <- cbind(league = lg, season = ss, method = m, par)
  }
}
bl_pred <- do.call(rbind, bl_pred); bl_par <- do.call(rbind, bl_par)
# 本專題模型（01_bundesliga.R 的結果）
old <- readRDS("results/bundesliga.rds")$pred
old <- data.frame(league = old$league, season = old$season,
                  method = ifelse(old$method == "eb", "本專題_經驗貝氏", "本專題_無收縮"),
                  p_set = old$p_set, y = old$win_a)
bl_all <- rbind(bl_pred, old)
bl_tab <- do.call(rbind, lapply(split(bl_all, bl_all$method), function(x) cbind(method = x$method[1], score(x$y, x$p_set))))
bl_tab <- bl_tab[order(bl_tab$log_loss), ]

# 配對 bootstrap（以「季 × 聯賽」為群集重抽）：本專題 − 各基準的 log loss 差
boot_diff <- function(all, ref, B = 2000, seed = 20261202) {
  set.seed(seed)
  all$cl <- paste(all$league, all$season)
  cls <- unique(all$cl)
  per <- function(sub) sapply(split(sub, sub$method), function(x) log_loss(x$y, x$p_set))
  base <- per(all)
  bs <- replicate(B, {
    pick <- sample(cls, replace = TRUE)
    sub <- do.call(rbind, lapply(pick, function(k) all[all$cl == k, ]))
    per(sub)
  })
  others <- setdiff(rownames(bs), ref)
  do.call(rbind, lapply(others, function(o) {
    dd <- bs[ref, ] - bs[o, ]
    data.frame(comparison = paste(ref, "−", o), diff = base[ref] - base[o],
               lower = quantile(dd, 0.025), upper = quantile(dd, 0.975))
  }))
}
bl_boot <- boot_diff(bl_all, "本專題_經驗貝氏")

# ---- (2) 4 館平台模擬 ---------------------------------------------------------
platform_compare <- function(dir) {
  ps <- read_platform_sim(dir)
  g <- ps$games; g$night <- paste(g$venue, g$date, g$session)
  info <- ps$players[, c("player", "home_venue", "level")]
  level <- setNames(ps$players$level, ps$players$player)
  ids <- ps$players$player
  dates <- sort(unique(g$date)); week <- as.integer(as.numeric(as.Date(g$date) - as.Date(dates[1])) %/% 7) + 1
  tr <- g[week <= 6, ]; te <- g[week > 6, ]
  y <- as.numeric(te$score_a > te$score_b)
  truth <- setNames(ps$truth$players$theta_true, ps$truth$players$player)

  acc <- new.env(); acc$pred <- list(); acc$rank <- list(); pl_par <- list()
  add <- function(name, p, r) {
    acc$pred[[length(acc$pred) + 1]] <- data.frame(method = name, p_set = p, y = y)
    acc$rank[[length(acc$rank) + 1]] <- data.frame(method = name,
      spearman = cor(r[ids], truth[ids], method = "spearman"))
  }
  # 只看自報：每球得分機率 = logit^-1(b × 兩隊平均自報差)，b 用訓練資料的每球結果估
  mean_level <- function(x) sapply(strsplit(x, ";", fixed = TRUE), function(v) mean(level[v]))
  dl <- mean_level(tr$team_a) - mean_level(tr$team_b)
  b <- coef(glm(cbind(tr$score_a, tr$score_b) ~ 0 + dl, family = binomial))[1]
  pr <- plogis(b * (mean_level(te$team_a) - mean_level(te$team_b)))
  add("只看自報", mapply(set_win_prob, pr, te$target), level)

  for (m in methods) for (ul in c(FALSE, TRUE)) {
    nm <- paste0(m, if (ul) "_自報起點" else "")
    par <- tune_baseline(m, tr, ids, level, use_level = ul)
    st <- fit_baseline(m, tr, ids, par, if (ul) level)
    pr <- baseline_run(m, te, st$r, state = st, update = FALSE)$pred[, "p_set"]
    full <- fit_baseline(m, g, ids, par, if (ul) level)
    add(nm, pr, full$r)
    pl_par[[length(pl_par) + 1]] <- cbind(method = nm, par)
  }
  # 本專題：線上貝氏更新（同屬 Glicko 家族，但用每球資訊與自報先驗）
  f_tr <- fit_platform_model(tr, info)
  on_st <- online_run(online_init(info, f_tr$sigma, f_tr$beta, setNames(f_tr$venues$alpha, f_tr$venues$venue)),
                      tr, delta = f_tr$delta)
  on_p <- sapply(seq_len(nrow(te)), function(i) {
    ta <- split_team(te$team_a[i]); tb <- split_team(te$team_b[i])
    eta <- mean(on_st[ta, "mu"]) - mean(on_st[tb, "mu"]) + f_tr$delta * (length(ta) - length(tb))
    set_win_prob(plogis(eta), te$target[i])
  })
  f_all <- fit_platform_model(g, info)
  on_all <- online_run(online_init(info, f_all$sigma, f_all$beta, setNames(f_all$venues$alpha, f_all$venues$venue)),
                       g, delta = f_all$delta)
  add("本專題_線上更新", on_p, setNames(on_all$mu, on_all$player))
  # 本專題：批次階層模型
  hp <- sapply(seq_len(nrow(te)), function(i)
    predict_set(f_tr, split_team(te$team_a[i]), split_team(te$team_b[i]), te$target[i])[["p_set"]])
  add("本專題_階層模型", hp, setNames(f_all$ratings$theta, f_all$ratings$player))

  pl_pred <- do.call(rbind, acc$pred)
  pl_tab <- do.call(rbind, lapply(split(pl_pred, pl_pred$method), function(x) cbind(method = x$method[1], score(x$y, x$p_set))))
  pl_tab <- merge(pl_tab, do.call(rbind, acc$rank))
  pl_tab <- pl_tab[order(-pl_tab$spearman), ]
  pl_par <- do.call(rbind, pl_par)
  list(table = pl_tab, par = pl_par, split = c(train_games = nrow(tr), test_games = nrow(te)))
}

main <- platform_compare(PLAT_DIR)
pl_tab <- main$table; pl_par <- main$par

# 30 份獨立重複資料（同一模擬器、種子 20261202001–030；與確認性種子不重疊）
REP_DIRS <- Sys.glob(file.path(Sys.getenv("PLAT_REPS", "/tmp/psim"), "rep*"))
rep_tab <- NULL; rep_sum <- NULL
if (length(REP_DIRS)) {
  rep_tab <- do.call(rbind, lapply(REP_DIRS, function(d) cbind(rep = basename(d), platform_compare(d)$table)))
  ref <- rep_tab[rep_tab$method == "本專題_階層模型", c("rep", "spearman", "log_loss")]
  rep_sum <- do.call(rbind, lapply(split(rep_tab, rep_tab$method), function(x) {
    m <- merge(x, ref, by = "rep", suffixes = c("", "_ref"))
    ds <- m$spearman_ref - m$spearman; dl <- m$log_loss_ref - m$log_loss
    se_s <- sd(ds) / sqrt(nrow(m)); se_l <- sd(dl) / sqrt(nrow(m)); tq <- qt(0.975, nrow(m) - 1)
    data.frame(method = x$method[1], reps = nrow(m), spearman = mean(x$spearman), log_loss = mean(x$log_loss),
               d_spearman = mean(ds), d_sp_lo = mean(ds) - tq * se_s, d_sp_hi = mean(ds) + tq * se_s,
               d_logloss = mean(dl), d_ll_lo = mean(dl) - tq * se_l, d_ll_hi = mean(dl) + tq * se_l,
               model_wins = mean(ds > 0))
  }))
  rep_sum <- rep_sum[order(-rep_sum$spearman), ]
}

out <- list(bundesliga = bl_tab, bundesliga_boot = bl_boot, bundesliga_par = bl_par,
            platform = pl_tab, platform_par = pl_par, platform_split = main$split,
            replicates = rep_tab, replicate_summary = rep_sum)
saveRDS(out, "results/baselines.rds")
writeLines(capture.output({
  cat("== 德甲（上半季訓練、預測下半季）\n"); print(bl_tab, digits = 3, row.names = FALSE)
  cat("\n本專題 − 基準的 log loss 差（負 = 本專題較好；95% 群集 bootstrap）\n"); print(bl_boot, digits = 3, row.names = FALSE)
  cat("\n== 4 館模擬（前 6 週訓練、後 2 週預測；Spearman 用全 8 週）\n"); print(pl_tab, digits = 3, row.names = FALSE)
  if (!is.null(rep_sum)) { cat("\n== 30 份重複資料：平均與「階層模型 − 該方法」的差（95% t 區間；model_wins = 階層模型排序較準的比例）\n"); print(rep_sum, digits = 3, row.names = FALSE) }
  cat("\n選到的超參數\n"); print(pl_par, row.names = FALSE)
}), "results/baselines_log.txt")
cat(readLines("results/baselines_log.txt"), sep = "\n")
