# =============================================================================
# 基準方法：現成的評分系統（Elo、Glicko）
#
# 用來回答：「直接用現成的評分系統就好，何必做貝氏階層模型？」
# 三種基準都是「打完一局就更新一次」的線上方法，隊伍實力 = 隊員評分平均：
#   elo_set   ：經典 Elo，結果只看這局贏或輸（S = 1 / 0）
#   elo_rally ：每球版 Elo，結果用得分比例 S = a / (a + b)，期望值是每球得分機率
#   glicko    ：Glicko-1（Glickman 1999），每人多帶一個評分偏差 RD，
#               打得越多 RD 越小、更新幅度越小；每晚開始前 RD 依 c 回升
# 評分尺度沿用 Elo 慣例：400 分差 = 勝算 10 倍。
# 起點可以全部 1500，或用自報程度：1500 + s * (自報 - 3)。
# =============================================================================

ELO_Q <- log(10) / 400

split_team <- function(x) strsplit(as.character(x), ";", fixed = TRUE)[[1]]

# 一局的預測：回傳 A 隊每球得分機率與贏局機率
baseline_predict <- function(method, ra, rb, target, rd_a = 0, rd_b = 0) {
  diff <- ra - rb
  if (method == "elo_set") {
    p_set <- 1 / (1 + 10^(-diff / 400))
    return(c(p_rally = NA, p_set = p_set))
  }
  if (method == "glicko") {
    g <- 1 / sqrt(1 + 3 * ELO_Q^2 * (rd_a^2 + rd_b^2) / pi^2)
    p_set <- 1 / (1 + 10^(-g * diff / 400))
    return(c(p_rally = NA, p_set = p_set))
  }
  p <- plogis(ELO_Q * diff)
  c(p_rally = p, p_set = set_win_prob(p, target))
}

# 依序跑完 games（需有 team_a, team_b, score_a, score_b, target；可選 night）
#   start：具名向量，球員起始評分；predict_only = TRUE 時只預測不更新
baseline_run <- function(method, games, start, K = 32, rd0 = 350, c_night = 30, rd_min = 30,
                         state = NULL, update = TRUE) {
  if (is.null(state)) state <- list(r = start, rd = setNames(rep(rd0, length(start)), names(start)))
  pred <- matrix(NA_real_, nrow(games), 2, dimnames = list(NULL, c("p_rally", "p_set")))
  night_prev <- ""
  for (g in seq_len(nrow(games))) {
    ta <- split_team(games$team_a[g]); tb <- split_team(games$team_b[g])
    if (method == "glicko" && !is.null(games$night)) {
      nk <- games$night[g]
      if (!identical(nk, night_prev)) {
        state$rd <- pmin(sqrt(state$rd^2 + c_night^2), rd0)
        night_prev <- nk
      }
    }
    ra <- mean(state$r[ta]); rb <- mean(state$r[tb])
    rda <- sqrt(mean(state$rd[ta]^2) / length(ta)); rdb <- sqrt(mean(state$rd[tb]^2) / length(tb))
    pr <- baseline_predict(method, ra, rb, games$target[g], rda, rdb)
    pred[g, ] <- pr
    if (!update) next
    a <- games$score_a[g]; b <- games$score_b[g]
    if (method == "elo_set") {
      s <- as.numeric(a > b); e <- pr[["p_set"]]
      state$r[ta] <- state$r[ta] + K * (s - e)
      state$r[tb] <- state$r[tb] - K * (s - e)
    } else if (method == "elo_rally") {
      s <- a / (a + b); e <- pr[["p_rally"]]
      state$r[ta] <- state$r[ta] + K * (s - e)
      state$r[tb] <- state$r[tb] - K * (s - e)
    } else {
      # Glicko-1：每位球員把對手隊當成一位「評分 = 隊伍平均、RD = 隊伍 RD」的對手
      upd <- function(ids, opp_r, opp_rd, s) {
        g <- 1 / sqrt(1 + 3 * ELO_Q^2 * opp_rd^2 / pi^2)
        e <- 1 / (1 + 10^(-g * (state$r[ids] - opp_r) / 400))
        d2 <- 1 / (ELO_Q^2 * g^2 * e * (1 - e))
        denom <- 1 / state$rd[ids]^2 + 1 / d2
        list(r = state$r[ids] + ELO_Q / denom * g * (s - e),
             rd = pmax(sqrt(1 / denom), rd_min))
      }
      s <- as.numeric(a > b)
      ua <- upd(ta, rb, rdb, s); ub <- upd(tb, ra, rda, 1 - s)
      state$r[ta] <- ua$r; state$rd[ta] <- ua$rd
      state$r[tb] <- ub$r; state$rd[tb] <- ub$rd
    }
  }
  list(state = state, pred = pred)
}

log_loss <- function(y, p) { p <- pmin(pmax(p, 1e-6), 1 - 1e-6); -mean(y * log(p) + (1 - y) * log(1 - p)) }

# 在訓練資料上選超參數：逐局「先預測、再更新」，取 log loss 最小者
tune_baseline <- function(method, games, ids, level = NULL, use_level = FALSE) {
  y <- as.numeric(games$score_a > games$score_b)
  Ks <- if (method == "glicko") c(NA) else c(4, 8, 16, 24, 32, 48, 64, 96)
  cs <- if (method == "glicko") c(0, 5, 15, 30, 60) else c(NA)
  rd0s <- if (method == "glicko") c(50, 100, 200, 350) else c(NA)
  ss <- if (use_level) c(0, 25, 50, 100, 150, 200) else 0
  grid <- expand.grid(K = Ks, c_night = cs, rd0 = rd0s, s = ss)
  grid$ll <- NA
  for (i in seq_len(nrow(grid))) {
    st <- setNames(rep(1500, length(ids)), ids)
    if (use_level) { lc <- level[ids] - 3; lc[is.na(lc)] <- 0; st <- st + grid$s[i] * lc }
    run <- baseline_run(method, games, st,
                        K = ifelse(is.na(grid$K[i]), 32, grid$K[i]),
                        rd0 = ifelse(is.na(grid$rd0[i]), 350, grid$rd0[i]),
                        c_night = ifelse(is.na(grid$c_night[i]), 30, grid$c_night[i]))
    grid$ll[i] <- log_loss(y, run$pred[, "p_set"])
  }
  grid[which.min(grid$ll), ]
}

# 用選好的超參數跑完訓練資料，回傳最後狀態
fit_baseline <- function(method, games, ids, par, level = NULL) {
  st <- setNames(rep(1500, length(ids)), ids)
  if (!is.null(level) && par$s > 0) { lc <- level[ids] - 3; lc[is.na(lc)] <- 0; st <- st + par$s * lc }
  baseline_run(method, games, st,
               K = ifelse(is.na(par$K), 32, par$K),
               rd0 = ifelse(is.na(par$rd0), 350, par$rd0),
               c_night = ifelse(is.na(par$c_night), 30, par$c_night))$state
}
