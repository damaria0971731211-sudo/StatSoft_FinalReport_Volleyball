# =============================================================================
# 檢定力分析（半參數快速版）：要多少球員、每人打幾局，才偵測得到各種自報偏誤？
#   不重跑比賽引擎，而是直接產生「估計實力 = 真實實力 + 誤差」，
#   誤差變異 = a + b / 局數，a、b 由預設平台資料的實際誤差校準（a=0.32, b=5.9，官方 z 尺度）。
#   a 主要來自跨館連結誤差與模型設定誤差，所以打再多局也不會趨近 0。
#   另跑 a = 0（連結完美，例如單一球館）當對照。
#   效果大小（官方尺度）：整體高估 0.30、男性 +0.20、球齡每年 −0.06、b_skill −0.34、σ 0.6
#   REPS（預設 300）、CORES（預設 4）。約 10–20 分鐘。
# =============================================================================
source("R/self_report_model.R"); library(parallel)
REPS <- as.integer(Sys.getenv("REPS", "300")); CORES <- as.integer(Sys.getenv("CORES", "4"))
EFF <- c(intercept = 0.30, male = 0.20, years_c = -0.06, b_skill = -0.34)
# 官方切點：德甲級寬 / 預設平台資料的母體 SD（約 0.57 SD 一級），中心 0
CUTS <- (level_width_bundesliga() / readRDS("results/platform.rds")$pop_sd) * c(-1.5, -0.5, 0.5, 1.5)
SIGMA <- 0.6; A_ERR <- 0.32; B_ERR <- 5.9

sim_once <- function(N, g, a) {
  years <- pmin(rpois(N, 4), 20); male <- rbinom(N, 1, 0.55)
  th <- 0.12 * (pmin(years, 10) - 4) + rnorm(N, 0, 0.85); z <- (th - mean(th)) / sd(th)
  rep_ <- (1 + EFF["b_skill"]) * z + EFF["intercept"] + EFF["male"] * male +
          EFF["years_c"] * (years - 3) + rnorm(N, 0, SIGMA)
  y <- official_level(rep_, CUTS)
  ev <- a + B_ERR / g                                  # 估計誤差變異
  raw <- z + rnorm(N, 0, sqrt(ev))
  X <- cbind(intercept = 1, male = male, years_c = years - 3)
  rc <- eb_recalibrate(raw, rep(ev, N), X)            # 先驗平均含性別、球齡（迴歸校準）
  zhat <- rc$z; se <- rc$se_z
  m <- fit_oprobit_me(y, zhat, se, X, CUTS)$coef
  m <- m[m$term %in% names(EFF), ]
  c(setNames(m$p, paste0("p_", m$term)), setNames(m$estimate, paste0("est_", m$term)),
    p_wilcoxon = wilcox.test(y, official_level(zhat, CUTS), paired = TRUE, alternative = "greater", exact = FALSE)$p.value)
}
grid <- expand.grid(N = c(100, 150, 300, 600, 1000, 2000, 4000), g = c(10, 25, 50, 100), a = c(A_ERR, 0))
RNGkind("L'Ecuyer-CMRG"); set.seed(20261126)
t0 <- Sys.time()
out <- mclapply(seq_len(nrow(grid)), function(i) {
  x <- grid[i, ]
  r <- t(replicate(REPS, tryCatch(sim_once(x$N, x$g, x$a), error = function(e) rep(NA_real_, 9))))
  # 方向正確且 p < .05 才算偵測到
  pw <- c(intercept = mean(r[, "p_intercept"] < .05 & r[, "est_intercept"] > 0, na.rm = TRUE),
          male = mean(r[, "p_male"] < .05 & r[, "est_male"] > 0, na.rm = TRUE),
          years_c = mean(r[, "p_years_c"] < .05 & r[, "est_years_c"] < 0, na.rm = TRUE),
          b_skill = mean(r[, "p_b_skill"] < .05 & r[, "est_b_skill"] < 0, na.rm = TRUE),
          wilcoxon = mean(r[, "p_wilcoxon"] < .05, na.rm = TRUE))
  bias <- colMeans(r[, paste0("est_", names(EFF))], na.rm = TRUE) - EFF
  data.frame(x, term = names(pw), power = pw,
             bias = c(bias, NA), row.names = NULL)
}, mc.cores = CORES)
pow <- do.call(rbind, out)
saveRDS(list(power = pow, cuts = CUTS, eff = EFF, sigma = SIGMA, a = A_ERR, b = B_ERR, reps = REPS), "results/power_grid.rds")
cat("用時", format(Sys.time() - t0), "\n")
print(reshape(pow[pow$a == A_ERR, c("N", "g", "term", "power")], idvar = c("N", "g"), timevar = "term", direction = "wide"), digits = 2)
