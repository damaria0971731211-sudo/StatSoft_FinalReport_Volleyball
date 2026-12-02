# =============================================================================
# 模型比較（B4）與機率校準（B2）
#
# B4：依「晚」分組的 5 折交叉驗證。同一晚的局一起留出，避免同晚資訊外洩。
#     比較四個模型，看每個元件各帶來多少預測力：
#       M1 只看自報     ：每球得分機率只由兩隊平均自報差決定
#       M2 只看比賽     ：Bradley-Terry 收縮估計，不用自報、不分球館
#       M3 自報先驗     ：M2 加上自報當先驗平均
#       M4 完整階層模型 ：M3 再加主場球館的隨機效果（本專題採用）
#     指標：留出局的每球 log loss（越小越好；用每一球而不是每局勝負，資訊量較多）
# B2：(a) 留出局的「A 隊贏這局」預測機率是否校準：可靠度圖＋Brier 分解（Murphy 1973）
#     (b) 後驗機率「實力高於全體平均」是否校準：報名門檻用的就是這種機率
#     (c) 95% 區間的涵蓋率
# 資料：主資料（種子 20261126）＋30 份重複資料（種子 20261202001–030）
# =============================================================================
suppressMessages(library(parallel))
source("R/rating_model.R"); source("R/platform_model.R"); source("R/read_platform_sim.R")
PLAT_DIR <- Sys.getenv("PLAT_DIR", "../volley-sim/platform")
REP_DIRS <- Sys.glob(file.path(Sys.getenv("PLAT_REPS", "/tmp/psim"), "rep*"))
DIRS <- c(main = PLAT_DIR, setNames(REP_DIRS, basename(REP_DIRS)))
K_FOLD <- 5

team_eta <- function(theta, team_a, team_b, delta) {
  ta <- strsplit(team_a, ";", fixed = TRUE); tb <- strsplit(team_b, ";", fixed = TRUE)
  mapply(function(a, b) mean(theta[a]) - mean(theta[b]) + delta * (length(a) - length(b)), ta, tb)
}
rally_ll <- function(a, b, p) -(a * log(p) + b * log(1 - p)) / (a + b)

fit_variant <- function(model, tr, info) {
  if (model == "M1_只看自報") {
    lv <- setNames(info$level, info$player)
    ml <- function(x) sapply(strsplit(x, ";", fixed = TRUE), function(v) mean(lv[v]))
    dl <- ml(tr$team_a) - ml(tr$team_b)
    b <- coef(glm(cbind(tr$score_a, tr$score_b) ~ 0 + dl, family = binomial))[1]
    return(list(theta = b * (lv - 3), delta = 0))
  }
  inf <- info
  if (model == "M2_只看比賽") inf$level <- NA_real_
  f <- fit_platform_model(tr, inf, use_venue = model == "M4_完整階層模型")
  list(theta = setNames(f$ratings$theta, f$ratings$player), delta = if (f$use_size) f$delta else 0)
}
MODELS <- c("M1_只看自報", "M2_只看比賽", "M3_自報先驗", "M4_完整階層模型")

one_dataset <- function(name, dir) {
  ps <- read_platform_sim(dir)
  g <- ps$games; info <- ps$players[, c("player", "home_venue", "level")]
  night <- paste(g$venue, g$date, g$session)
  un <- unique(night)
  set.seed(20261202)
  fold_of_night <- setNames(sample(rep_len(seq_len(K_FOLD), length(un))), un)
  fold <- fold_of_night[night]
  cv <- list()
  for (k in seq_len(K_FOLD)) {
    tr <- g[fold != k, ]; te <- g[fold == k, ]
    for (m in MODELS) {
      f <- fit_variant(m, tr, info)
      p <- plogis(team_eta(f$theta, te$team_a, te$team_b, f$delta))
      cv[[length(cv) + 1]] <- data.frame(data = name, fold = k, model = m,
        rally_ll = rally_ll(te$score_a, te$score_b, p),
        p_set = mapply(set_win_prob, p, te$target), win = as.numeric(te$score_a > te$score_b))
    }
  }
  cv <- do.call(rbind, cv)
  # 全資料完整模型：後驗機率校準與區間涵蓋
  f <- fit_platform_model(g, info)
  m <- merge(f$ratings, ps$truth$players)
  k_scale <- coef(lm(theta ~ theta_true, data = m))[2]
  t <- k_scale * (m$theta_true - mean(m$theta_true))
  post <- data.frame(data = name, player = m$player, sets = m$sets,
                     p_above = pnorm(m$theta / m$se), truly_above = as.numeric(t > 0),
                     covered = as.numeric(m$lower < t & t < m$upper))
  list(cv = cv, post = post)
}

res <- mclapply(names(DIRS), function(n) one_dataset(n, DIRS[[n]]), mc.cores = 4)
cv <- do.call(rbind, lapply(res, `[[`, "cv")); post <- do.call(rbind, lapply(res, `[[`, "post"))

# ---- B4 彙整：每份資料的平均每球 log loss，再看與 M4 的配對差 ----------------
per <- aggregate(rally_ll ~ data + model, cv, mean)
ref <- per[per$model == "M4_完整階層模型", c("data", "rally_ll")]
cmp <- do.call(rbind, lapply(MODELS, function(mm) {
  x <- merge(per[per$model == mm, ], ref, by = "data", suffixes = c("", "_M4"))
  d <- (x$rally_ll - x$rally_ll_M4) * 1000           # 以「每 1,000 球」表示
  tq <- qt(0.975, nrow(x) - 1)
  data.frame(model = mm, datasets = nrow(x), rally_ll = mean(x$rally_ll),
             diff_vs_M4_per1000 = mean(d), lo = mean(d) - tq * sd(d) / sqrt(nrow(x)),
             hi = mean(d) + tq * sd(d) / sqrt(nrow(x)), M4_better_share = mean(d > 0))
}))

# ---- B2 彙整 -------------------------------------------------------------------
m4 <- cv[cv$model == "M4_完整階層模型", ]
bins <- cut(m4$p_set, breaks = seq(0, 1, 0.1), include.lowest = TRUE)
rel <- data.frame(bin = levels(bins),
                  n = as.integer(table(bins)),
                  mean_pred = as.numeric(tapply(m4$p_set, bins, mean)),
                  obs_rate = as.numeric(tapply(m4$win, bins, mean)))
rel <- rel[rel$n > 0, ]
rel$lo <- mapply(function(x, n) binom.test(round(x * n), n)$conf.int[1], rel$obs_rate, rel$n)
rel$hi <- mapply(function(x, n) binom.test(round(x * n), n)$conf.int[2], rel$obs_rate, rel$n)
# Murphy 分解：Brier = 可靠度（越小越好）− 解析度（越大越好）＋ 不確定度
ob <- mean(m4$win)
brier <- c(brier = mean((m4$p_set - m4$win)^2),
           reliability = sum(rel$n * (rel$mean_pred - rel$obs_rate)^2) / nrow(m4),
           resolution = sum(rel$n * (rel$obs_rate - ob)^2) / nrow(m4),
           uncertainty = ob * (1 - ob))
pb <- cut(post$p_above, breaks = seq(0, 1, 0.1), include.lowest = TRUE)
post_rel <- data.frame(bin = levels(pb), n = as.integer(table(pb)),
                       mean_prob = as.numeric(tapply(post$p_above, pb, mean)),
                       truly_above = as.numeric(tapply(post$truly_above, pb, mean)))
post_rel <- post_rel[post_rel$n > 0, ]
hi_conf <- post[post$p_above >= 0.8, ]
summary_post <- c(coverage95 = mean(post$covered),
                  share_p_ge_0.8 = mean(post$p_above >= 0.8),
                  truly_above_given_p_ge_0.8 = mean(hi_conf$truly_above),
                  mean_prob_given_p_ge_0.8 = mean(hi_conf$p_above))

out <- list(cv = cv, cv_compare = cmp, reliability = rel, brier = brier,
            post = post, post_reliability = post_rel, post_summary = summary_post,
            datasets = names(DIRS), k_fold = K_FOLD)
saveRDS(out, "results/model_checks.rds")
writeLines(capture.output({
  cat("== B4 依晚分組 5 折交叉驗證（", length(DIRS), "份資料）\n")
  cat("diff_vs_M4_per1000 = 該模型比 M4 多出的每 1,000 球 log loss（正 = M4 較好）\n")
  print(cmp, digits = 3, row.names = FALSE)
  cat("\n== B2(a) 留出局勝率預測的可靠度（M4）\n"); print(rel, digits = 3, row.names = FALSE)
  print(round(brier, 4))
  cat("\n== B2(b) 後驗機率「實力高於平均」的校準\n"); print(post_rel, digits = 3, row.names = FALSE)
  print(round(summary_post, 3))
}), "results/model_checks_log.txt")
cat(readLines("results/model_checks_log.txt"), sep = "\n")
