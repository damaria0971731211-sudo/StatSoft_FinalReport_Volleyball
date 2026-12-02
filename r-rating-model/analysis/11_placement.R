# =============================================================================
# 自適應定級場（B6）：新人要怎麼排，評分才最快可信？
#
# 05_cold_start.R 發現：隨機排隊時，新人約要 53 局區間才縮到一個級距，
# 因為一局只有一個比分，卻要分給 4–6 位隊友。這裡問：如果平台幫新人「排」比賽，能快多少？
#
# 設計：每局從當晚 24 位在場的老球員中挑隊友與對手，三種排法：
#   S1 隨機          ：新人隨機分進 5 人隊，對手也是隨機 5 人（現況）
#   S2 小隊＋老手    ：新人分進 4 人隊，隊友從當晚評分最穩定（後驗變異最小）的 8 位老手中隨機挑 3 位；對手隨機 4 人
#                       （隨機挑而不是固定挑前 3 名：試跑發現固定同一批隊友時，他們的估計誤差會一直轉嫁給新人）
#   S3 定級場（最佳化）：同 S2，再從 300 組候選對手中，挑「預期打完後新人後驗變異最小」的一組
#                       （等於讓比賽預期最接近五五波，同時避開不確定的球員）
# 新人的評分用平台的線上更新（platform_model.R 的 online_update），先驗＝自報（含誤差）。
# 比賽結果用模擬真值逐球產生（20 分局、上限 25 分）。400 位新人 × 60 局，第 i 位新人種子 2026120600 + i（三種排法用同一批新人，可配對比較）。
# 指標：(1) 新人後驗標準差隨局數下降；(2) 估計與真實實力的誤差（RMSE）。
# =============================================================================
source("R/rating_model.R"); source("R/platform_model.R"); source("R/read_platform_sim.R")
PLAT_DIR <- Sys.getenv("PLAT_DIR", "../volley-sim/platform")
N_NEW <- as.integer(Sys.getenv("N_NEW", "400")); N_SETS <- 60; N_CAND <- 300; TARGET <- 20; CAP <- 25

ps <- read_platform_sim(PLAT_DIR)
info <- ps$players[, c("player", "home_venue", "level")]
fit <- fit_platform_model(ps$games, info)
# 老球員的評分：用 8 週全部資料的批次階層模型（區間涵蓋率經 09 檢查約 98%）
# 試跑時改用線上更新的結果，發現它對常打的人過度自信（變異小、誤差卻較大），所以不用
vet <- data.frame(player = fit$ratings$player, mu = fit$ratings$theta, v = fit$ratings$se^2,
                  sets = fit$ratings$sets)
rownames(vet) <- vet$player
m <- merge(fit$ratings, ps$truth$players)
k_scale <- coef(lm(theta ~ theta_true, data = m))[2]
truth_all <- setNames(k_scale * (ps$truth$players$theta_true - mean(ps$truth$players$theta_true)),
                      ps$truth$players$player)
vet$true <- truth_all[vet$player]
sd_pop <- sd(truth_all)
level_sd <- fit$beta          # 自報每一級對應的實力差（模型尺度）

sim_set <- function(p) {       # 一局：逐球直到達 TARGET 且領先 2 分，或達 CAP
  a <- 0; b <- 0
  repeat {
    if (runif(1) < p) a <- a + 1 else b <- b + 1
    if ((max(a, b) >= TARGET && abs(a - b) >= 2) || max(a, b) >= CAP) return(c(a, b))
  }
}

run_newcomer <- function(strategy, seed) {
  set.seed(seed)
  th_new <- rnorm(1, 0, sd_pop)
  prior_mu <- th_new + rnorm(1, 0, fit$sigma)        # 自報有誤差：先驗平均離真值約一個 sigma
  mu <- prior_mu; v <- fit$sigma^2
  out <- matrix(NA_real_, N_SETS, 2)
  for (s in seq_len(N_SETS)) {
    present <- vet[sample(nrow(vet), 24), ]
    if (strategy == "S1_隨機") {
      mates <- present[1:4, ]; opp <- present[5:9, ]
    } else {
      stable <- present[order(present$v)[1:8], ]
      mates <- stable[sample(8, 3), ]
      rest <- present[!present$player %in% mates$player, ]
      if (strategy == "S2_小隊老手") {
        opp <- rest[sample(nrow(rest), 4), ]
      } else {
        best <- Inf
        for (c in seq_len(N_CAND)) {
          o <- rest[sample(nrow(rest), 4), ]
          eta <- (mu + sum(mates$mu)) / 4 - mean(o$mu)
          s2 <- (v + sum(mates$v)) / 16 + sum(o$v) / 16
          kap <- 1 / sqrt(1 + pi * s2 / 8); p <- plogis(kap * eta)
          v_after <- 1 / (1 / v + (1 / 16) * kap^2 * (1.8 * TARGET) * p * (1 - p))
          if (v_after < best) { best <- v_after; opp <- o }
        }
      }
    }
    na <- nrow(mates) + 1; nb <- nrow(opp)
    p_true <- plogis((th_new + sum(mates$true)) / na - mean(opp$true) + fit$delta * (na - nb))
    sc <- sim_set(p_true)
    st <- rbind(data.frame(player = "NEW", mu = mu, v = v, sets = 0L),
                vet[c(mates$player, opp$player), c("player", "mu", "v", "sets")])
    rownames(st) <- st$player
    st <- online_update(st, c("NEW", mates$player), opp$player, sc[1], sc[2], fit$delta)
    mu <- st["NEW", "mu"]; v <- st["NEW", "v"]
    out[s, ] <- c(sqrt(v), mu - th_new)
  }
  data.frame(strategy = strategy, id = seed, set = seq_len(N_SETS), post_sd = out[, 1], err = out[, 2],
             prior_err = prior_mu - th_new)
}

STRATS <- c("S1_隨機", "S2_小隊老手", "S3_定級場")
res <- do.call(rbind, parallel::mclapply(STRATS, function(st)
  do.call(rbind, lapply(2026120600 + seq_len(N_NEW), function(sd) run_newcomer(st, sd))), mc.cores = 3))

curve <- do.call(rbind, lapply(split(res, list(res$strategy, res$set)), function(x)
  data.frame(strategy = x$strategy[1], set = x$set[1], post_sd = mean(x$post_sd),
             rmse = sqrt(mean(x$err^2)), level_hit = mean(abs(x$err) < level_sd / 2))))
curve <- curve[order(curve$strategy, curve$set), ]
# 「達到 S1 打 30 局的精準度」各要幾局（以 RMSE 計）
ref <- curve$rmse[curve$strategy == "S1_隨機" & curve$set == 30]
need <- sapply(STRATS, function(st) { x <- curve[curve$strategy == st, ]; x$set[which(x$rmse <= ref)[1]] })
# 局數 20 時的 RMSE 差：以新人為單位配對 bootstrap
boot_ci <- function(a, b, B = 2000) {
  set.seed(20261207)
  bs <- replicate(B, { i <- sample(length(a), replace = TRUE); sqrt(mean(a[i]^2)) - sqrt(mean(b[i]^2)) })
  c(diff = sqrt(mean(a^2)) - sqrt(mean(b^2)), lo = quantile(bs, 0.025), hi = quantile(bs, 0.975))
}
e20 <- lapply(STRATS, function(st) res$err[res$strategy == st & res$set == 20])
names(e20) <- STRATS
ci20 <- rbind(`S3 − S1` = boot_ci(e20$S3_定級場, e20$S1_隨機), `S2 − S1` = boot_ci(e20$S2_小隊老手, e20$S1_隨機))

out <- list(curve = curve, sets_to_match_S1_30 = need, rmse_diff_at_20 = ci20,
            settings = c(n_new = N_NEW, n_sets = N_SETS, n_cand = N_CAND, sigma = fit$sigma,
                         level_sd = level_sd, sd_pop = sd_pop))
saveRDS(out, "results/placement.rds")
writeLines(capture.output({
  cat("== 新人評分精準度（", N_NEW, "位新人）\n")
  print(curve[curve$set %in% c(1, 5, 10, 20, 30, 45, 60), ], digits = 3, row.names = FALSE)
  cat("\n達到「隨機排 30 局」的 RMSE 所需局數：\n"); print(need)
  cat("\n第 20 局 RMSE 差（95% bootstrap）：\n"); print(round(ci20, 4))
}), "results/placement_log.txt")
cat(readLines("results/placement_log.txt"), sep = "\n")
