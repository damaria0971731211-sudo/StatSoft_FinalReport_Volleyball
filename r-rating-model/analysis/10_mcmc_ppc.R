# =============================================================================
# 完整貝氏（HMC，自己用 base R＋Matrix 寫）與後驗預測檢查（B5）
#
# (1) 平台模型原本用「經驗貝氏＋Laplace 近似」：超參數 sigma、sigma_v 取一個最佳值，
#     後驗用常態近似。這裡改成完整貝氏，把 sigma、sigma_v 也當未知數一起抽樣：
#       sigma, sigma_v ~ 半常態(0, 1)，其餘先驗與 platform_model.R 相同
#     用 Hamiltonian Monte Carlo（leapfrog、對角質量矩陣取 Laplace 的後驗變異數、
#     暖身期自動調步長），4 條鏈各 1,000 次暖身、4,000 次抽樣。診斷：split R-hat、有效樣本數（ESS）。
#     問：Laplace 近似算出的實力與區間，跟完整貝氏差多少？
# (2) 後驗預測檢查：用後驗抽樣「重新打一次」每一局，看模型生出來的比分
#     （平均分差、接近比賽比例、懸殊比賽比例、deuce 比例）像不像實際資料。
#     做兩份：4 館模擬資料（用 HMC 抽樣）、德甲真實比分（用經驗貝氏估計＋常態抽樣）。
#     德甲那份才是真正考驗「每一球獨立」這個假設的地方。
# =============================================================================
suppressMessages(library(parallel))
source("R/rating_model.R"); source("R/platform_model.R"); source("R/read_platform_sim.R")
PLAT_DIR <- Sys.getenv("PLAT_DIR", "../volley-sim/platform")
N_WARM <- as.integer(Sys.getenv("HMC_WARM", "1000")); N_KEEP <- as.integer(Sys.getenv("HMC_KEEP", "4000"))
N_CHAIN <- 4

ps <- read_platform_sim(PLAT_DIR)
g <- ps$games; info <- ps$players[, c("player", "home_venue", "level")]
fit <- fit_platform_model(g, info)
d <- fit$design
p <- ncol(d$X); k <- ncol(d$Lm); V <- ncol(d$A); n <- nrow(d$X)
D <- as(cbind(Matrix(0, n, k, sparse = TRUE), d$size_diff, Matrix(0, n, V, sparse = TRUE), d$X), "CsparseMatrix")
M <- as(cbind(-d$Lm, Matrix(0, p, 1, sparse = TRUE), -d$A, Diagonal(p)), "CsparseMatrix")
Dt <- t(D); Mt <- t(M)
Nn <- d$a + d$b; aa <- d$a
i_beta <- seq_len(k); i_delta <- k + 1; i_alpha <- k + 1 + seq_len(V); i_theta <- k + 1 + V + seq_len(p)
n_u <- k + 1 + V + p; i_ls <- n_u + 1; i_lsv <- n_u + 2

log_post <- function(x) {
  u <- x[1:n_u]; s <- exp(x[i_ls]); sv <- exp(x[i_lsv])
  eta <- as.numeric(D %*% u); r <- as.numeric(M %*% u); al <- u[i_alpha]
  ll <- sum(aa * eta - Nn * log1p(exp(eta)))
  lp <- -0.5 * sum(r^2) / s^2 - p * x[i_ls] - 0.5 * sum(al^2) / sv^2 - V * x[i_lsv] -
    0.5 * sum(u[i_beta]^2) / 100 - 0.5 * u[i_delta]^2 -
    0.5 * s^2 + x[i_ls] - 0.5 * sv^2 + x[i_lsv]
  ll + lp
}
grad_post <- function(x) {
  u <- x[1:n_u]; s <- exp(x[i_ls]); sv <- exp(x[i_lsv])
  eta <- as.numeric(D %*% u); r <- as.numeric(M %*% u); al <- u[i_alpha]
  gu <- as.numeric(Dt %*% (aa - Nn * plogis(eta))) - as.numeric(Mt %*% r) / s^2
  gu[i_beta] <- gu[i_beta] - u[i_beta] / 100
  gu[i_delta] <- gu[i_delta] - u[i_delta]
  gu[i_alpha] <- gu[i_alpha] - al / sv^2
  c(gu, sum(r^2) / s^2 - p - s^2 + 1, sum(al^2) / sv^2 - V - sv^2 + 1)
}

# 起點與質量矩陣：Laplace 解
f_map <- fit_platform_map(d, fit$sigma, fit$sigma_v, TRUE, TRUE)
x_map <- c(f_map$u, log(fit$sigma), log(fit$sigma_v))
var_u <- diag(as.matrix(solve(f_map$H)))
m_inv <- c(var_u, 0.05, 0.3)       # 對角「質量矩陣的反矩陣」≈ 後驗變異數

hmc_chain <- function(seed) {
  set.seed(seed)
  x <- x_map + rnorm(length(x_map)) * sqrt(m_inv) * 0.5
  lp <- log_post(x); gr <- grad_post(x)
  eps <- 0.1; log_eps_bar <- 0; h_bar <- 0; mu <- log(10 * eps)   # 對偶平均（Hoffman & Gelman 2014）
  keep <- matrix(NA_real_, N_KEEP, length(x)); acc <- numeric(N_WARM + N_KEEP)
  for (it in seq_len(N_WARM + N_KEEP)) {
    L <- sample(10:20, 1)
    mom <- rnorm(length(x)) / sqrt(m_inv)
    x1 <- x; g1 <- gr; m1 <- mom + 0.5 * eps * g1
    for (l in seq_len(L)) {
      x1 <- x1 + eps * m_inv * m1
      g1 <- grad_post(x1)
      if (l < L) m1 <- m1 + eps * g1
    }
    m1 <- m1 + 0.5 * eps * g1
    lp1 <- log_post(x1)
    log_r <- lp1 - lp - 0.5 * sum(m1^2 * m_inv) + 0.5 * sum(mom^2 * m_inv)
    a <- if (is.finite(log_r)) min(1, exp(log_r)) else 0
    if (runif(1) < a) { x <- x1; lp <- lp1; gr <- g1 }
    acc[it] <- a
    if (it <= N_WARM) {
      h_bar <- (1 - 1 / (it + 10)) * h_bar + (0.8 - a) / (it + 10)
      log_eps <- mu - sqrt(it) / 0.05 * h_bar
      eta_w <- it^(-0.75); log_eps_bar <- eta_w * log_eps + (1 - eta_w) * log_eps_bar
      eps <- exp(log_eps)
      if (it == N_WARM) eps <- exp(log_eps_bar)
    } else keep[it - N_WARM, ] <- x
  }
  list(draws = keep, accept = mean(acc[-seq_len(N_WARM)]), eps = eps)
}

t0 <- Sys.time()
chains <- mclapply(20261202 + 1:N_CHAIN, hmc_chain, mc.cores = N_CHAIN)
hmc_time <- as.numeric(difftime(Sys.time(), t0, units = "secs"))

# ---- 診斷 -----------------------------------------------------------------------
ess_1 <- function(x) {      # 單一序列的有效樣本數（Geyer 初始正序列）
  n <- length(x); if (sd(x) == 0) return(NA)
  ac <- acf(x, lag.max = min(n - 1, 500), plot = FALSE)$acf[-1]
  s <- 0
  for (t in seq(1, length(ac) - 1, by = 2)) { pr <- ac[t] + ac[t + 1]; if (pr < 0) break; s <- s + pr }
  n / (1 + 2 * s)
}
split_rhat_ess <- function(mat) {   # mat：抽樣次數 × 鏈數
  h <- floor(nrow(mat) / 2)
  sp <- cbind(mat[1:h, , drop = FALSE], mat[(h + 1):(2 * h), , drop = FALSE])
  m <- ncol(sp); nn <- nrow(sp)
  B <- nn * var(colMeans(sp)); W <- mean(apply(sp, 2, var))
  rhat <- sqrt(((nn - 1) / nn * W + B / nn) / W)
  c(rhat = rhat, ess = sum(apply(mat, 2, ess_1)))
}
par_names <- c(paste0("beta", i_beta), "delta", paste0("alpha_", d$venues), d$ids, "log_sigma", "log_sigma_v")
diag_tab <- t(sapply(seq_along(par_names), function(j)
  split_rhat_ess(sapply(chains, function(ch) ch$draws[, j]))))
diag_tab <- data.frame(par = par_names, diag_tab)
draws <- do.call(rbind, lapply(chains, `[[`, "draws"))

# ---- Laplace（經驗貝氏）vs 完整貝氏 -----------------------------------------------
th_draws <- draws[, i_theta]
th_draws <- th_draws - rowMeans(th_draws)               # 和 Laplace 一樣以全體平均為 0
hmc <- data.frame(player = d$ids, mean = colMeans(th_draws), sd = apply(th_draws, 2, sd),
                  lo = apply(th_draws, 2, quantile, 0.025), hi = apply(th_draws, 2, quantile, 0.975))
cmpd <- merge(merge(hmc, fit$ratings[, c("player", "theta", "se", "lower", "upper", "sets")]), ps$truth$players)
k_scale <- coef(lm(theta ~ theta_true, data = cmpd))[2]
t_true <- k_scale * (cmpd$theta_true - mean(cmpd$theta_true))
laplace_vs_hmc <- data.frame(
  quantity = c("實力點估計的相關", "後驗標準差比（Laplace ÷ HMC）中位數", "Spearman（Laplace）",
               "Spearman（HMC）", "95% 區間涵蓋率（Laplace）", "95% 區間涵蓋率（HMC）",
               "sigma：經驗貝氏點估計", "sigma：HMC 後驗中位數", "sigma：HMC 95% 區間下限", "sigma：HMC 95% 區間上限",
               "sigma_v：經驗貝氏點估計", "sigma_v：HMC 後驗中位數", "sigma_v：HMC 95% 區間下限", "sigma_v：HMC 95% 區間上限"),
  value = c(cor(cmpd$mean, cmpd$theta), median(cmpd$se / cmpd$sd),
            cor(cmpd$theta, t_true, method = "spearman"), cor(cmpd$mean, t_true, method = "spearman"),
            mean(cmpd$lower < t_true & t_true < cmpd$upper), mean(cmpd$lo < t_true & t_true < cmpd$hi),
            fit$sigma, exp(quantile(draws[, i_ls], c(0.5, 0.025, 0.975))),
            fit$sigma_v, exp(quantile(draws[, i_lsv], c(0.5, 0.025, 0.975)))))

# ---- 後驗預測檢查 -----------------------------------------------------------------
sim_scores <- function(p, target, cap) {
  # 一次模擬很多局：逐球伯努利，直到某隊達 target 且領先 2 分，或達 cap
  n <- length(p); maxr <- 2 * max(cap) + 2
  wins <- matrix(runif(n * maxr) < p, n, maxr)
  ca <- t(apply(wins, 1, cumsum)); cb <- matrix(rep(seq_len(maxr), each = n), n) - ca
  hi <- pmax(ca, cb); lo <- pmin(ca, cb)
  done <- (hi >= target & hi - lo >= 2) | hi >= cap
  end <- max.col(done, ties.method = "first")
  cbind(a = ca[cbind(seq_len(n), end)], b = cb[cbind(seq_len(n), end)])
}
ppc_stats <- function(a, b, target) {
  m <- abs(a - b)
  c(平均分差 = mean(m), 分差標準差 = sd(m), 接近比賽比例 = mean(m <= 3),
    懸殊比賽比例 = mean(m >= 10), deuce比例 = mean(pmin(a, b) >= target - 1))
}
ppc_run <- function(p_mat, target, cap, obs_a, obs_b, seed) {
  set.seed(seed)
  obs <- ppc_stats(obs_a, obs_b, target)
  rep <- t(apply(p_mat, 1, function(pp) { s <- sim_scores(pp, target, cap); ppc_stats(s[, 1], s[, 2], target) }))
  data.frame(stat = names(obs), observed = obs, rep_mean = colMeans(rep),
             rep_lo = apply(rep, 2, quantile, 0.025), rep_hi = apply(rep, 2, quantile, 0.975),
             ppp = colMeans(sweep(rep, 2, obs, ">=")))
}
# 4 館模擬：200 組 HMC 抽樣
set.seed(20261203); sel <- sample(nrow(draws), 200)
p_plat <- plogis(draws[sel, 1:n_u] %*% t(as.matrix(D)))
cap_plat <- pmax(25, g$target + 2)
ppc_plat <- ppc_run(p_plat, g$target, cap_plat, g$score_a, g$score_b, 20261203)

# 德甲：各季各聯賽用經驗貝氏估計，實力以常態後驗抽樣（每 25 分局，第五局 15 分另計）
bl <- read.csv("data/public/bundesliga_sets.csv", stringsAsFactors = FALSE)
bl <- bl[bl$target == 25, ]
p_bl <- NULL
for (key in unique(paste(bl$league, bl$season))) {
  idx <- which(paste(bl$league, bl$season) == key)
  f <- fit_rating_model(bl[idx, ], use_level = FALSE, use_pairs = FALSE)
  th <- f$ratings$theta; se <- f$ratings$se; names(th) <- names(se) <- f$ratings$player
  set.seed(20261204)
  dr <- sapply(seq_len(200), function(s) {
    t <- rnorm(length(th), th, se); names(t) <- names(th)
    plogis(t[bl$team_a[idx]] - t[bl$team_b[idx]])
  })
  p_bl <- rbind(p_bl, dr)
}
ord <- unlist(lapply(unique(paste(bl$league, bl$season)), function(key) which(paste(bl$league, bl$season) == key)))
ppc_bl <- ppc_run(t(p_bl), rep(25, nrow(bl)), rep(1000, nrow(bl)), bl$score_a[ord], bl$score_b[ord], 20261205)

out <- list(diagnostics = diag_tab, accept = sapply(chains, `[[`, "accept"), eps = sapply(chains, `[[`, "eps"),
            hmc_seconds = hmc_time, compare = laplace_vs_hmc, theta = cmpd,
            sigma_draws = exp(draws[, c(i_ls, i_lsv)]),
            ppc_platform = ppc_plat, ppc_bundesliga = ppc_bl, n_bundesliga_sets = nrow(bl))
saveRDS(out, "results/mcmc_ppc.rds")
writeLines(capture.output({
  cat(sprintf("HMC：%d 條鏈 × (%d 暖身＋%d 抽樣)，耗時 %.0f 秒；接受率 %s\n", N_CHAIN, N_WARM, N_KEEP, hmc_time,
              paste(round(out$accept, 2), collapse = " / ")))
  cat(sprintf("診斷：最大 R-hat %.3f；最小 ESS %.0f（%s）\n", max(diag_tab$rhat, na.rm = TRUE),
              min(diag_tab$ess, na.rm = TRUE), diag_tab$par[which.min(diag_tab$ess)]))
  print(laplace_vs_hmc, digits = 3, row.names = FALSE)
  cat("\n== 後驗預測檢查：4 館模擬（", nrow(g), "局）\n"); print(ppc_plat, digits = 3, row.names = FALSE)
  cat("\n== 後驗預測檢查：德甲 25 分局（", nrow(bl), "局）\n"); print(ppc_bl, digits = 3, row.names = FALSE)
}), "results/mcmc_ppc_log.txt")
cat(readLines("results/mcmc_ppc_log.txt"), sep = "\n")
