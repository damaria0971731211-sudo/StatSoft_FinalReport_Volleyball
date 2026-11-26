# =============================================================================
# 自報程度偏誤：檢定與序位迴歸
#
# 官方級距（平台定義，常模參照）：
#   z_i = 球員實力相對全體活躍球員的標準分數；級距切點 c = (-1.2, -0.4, 0.4, 1.2)
#   → 1 級約後 12%、5 級約前 12%。
#
# 主模型：含測量誤差的序位 probit（切點固定 = 官方切點，所以整體高估可識別）
#   自認實力 r_i = λ z_i + x_i'b + ε_i,  ε_i ~ N(0, σ²)，自報級 = r_i 落在哪兩個切點之間
#   x_i：截距（整體高估）、男性、球齡−3、主場（相對 V01）
#   λ = 1 + b_skill；λ < 1 表示「越弱越高估」（Dunning–Kruger 型）
#   z_i 是從比賽估出來的，有誤差：z_i | 資料 ~ N(ẑ_i, s_i²)，積分後
#   P(Y_i ≥ k) = Φ((λ ẑ_i + x_i'b − c_{k-1}) / sqrt(σ² + λ² s_i²))
# =============================================================================

OFFICIAL_CUTS <- c(-1.2, -0.4, 0.4, 1.2)

# 把實力估計換成官方 z 尺度：母體 SD ≈ sqrt(var(後驗平均) + mean(後驗變異))
to_official <- function(theta, se) {
  m <- mean(theta); s <- sqrt(var(theta) + mean(se^2))
  list(z = (theta - m) / s, se_z = se / s, pop_sd = s)
}
official_level <- function(z, cuts = OFFICIAL_CUTS) 1L + findInterval(z, cuts)

# 每位球員「自報比官方高」的後驗機率：P(z < c_{自報-1})
p_overstate <- function(level, z, se_z, cuts = OFFICIAL_CUTS) {
  lo <- c(-Inf, cuts)[level]
  ifelse(level == 1, 0, pnorm((lo - z) / se_z))
}

# 序位 probit，切點固定，含測量誤差 ------------------------------------------
fit_oprobit_me <- function(y, z, se_z, X, cuts = OFFICIAL_CUTS, free_lambda = TRUE) {
  X <- as.matrix(X); k <- ncol(X)
  cc <- c(-Inf, cuts, Inf)
  nll <- function(par) {
    b <- par[1:k]; lam <- if (free_lambda) par[k + 1] else 1; ls <- par[length(par)]
    mu <- lam * z + as.numeric(X %*% b)
    s <- sqrt(exp(2 * ls) + lam^2 * se_z^2)
    pr <- pnorm((mu - cc[y]) / s) - pnorm((mu - cc[y + 1]) / s)
    -sum(log(pmax(pr, 1e-300)))
  }
  start <- c(rep(0, k), if (free_lambda) 1, log(0.6))
  opt <- optim(start, nll, method = "BFGS", hessian = TRUE, control = list(maxit = 500, reltol = 1e-10))
  V <- tryCatch(solve(opt$hessian), error = function(e) MASS::ginv(opt$hessian))
  nm <- c(colnames(X), if (free_lambda) "lambda", "log_sigma")
  est <- setNames(opt$par, nm); se <- setNames(sqrt(pmax(diag(V), 0)), nm)
  # 回報 b_skill = λ − 1、σ
  tab <- data.frame(term = nm, estimate = est, se = se)
  if (free_lambda) {
    i <- which(nm == "lambda"); tab$term[i] <- "b_skill"; tab$estimate[i] <- est[i] - 1
  }
  i <- which(nm == "log_sigma"); tab$term[i] <- "sigma"
  tab$estimate[i] <- exp(est[i]); tab$se[i] <- exp(est[i]) * se[i]
  tab$lower <- tab$estimate - 1.96 * tab$se; tab$upper <- tab$estimate + 1.96 * tab$se
  tab$z <- ifelse(tab$term == "sigma", NA, tab$estimate / tab$se)
  tab$p <- 2 * pnorm(-abs(tab$z))
  rownames(tab) <- NULL
  list(coef = tab, loglik = -opt$value, convergence = opt$convergence, vcov = V, par = opt$par)
}

# 設計矩陣：截距＋男性＋(球齡−3)＋主場虛擬變數（基準 V01）
make_X <- function(players, venues = TRUE) {
  X <- cbind(intercept = 1, male = players$male, years_c = players$years - 3)
  if (venues && "venue" %in% names(players)) {
    v <- factor(players$venue)
    if (nlevels(v) > 1) {
      D <- model.matrix(~ v)[, -1, drop = FALSE]
      colnames(D) <- paste0("venue_", levels(v)[-1])
      X <- cbind(X, D)
    }
  }
  X
}

# 簡單、好解釋的配對檢定 --------------------------------------------------------
stuart_maxwell <- function(a, b, levels = 1:5) {
  tb <- table(factor(a, levels), factor(b, levels))
  keep <- rowSums(tb) + colSums(tb) > 0
  tb <- tb[keep, keep, drop = FALSE]; K <- nrow(tb)
  d <- (rowSums(tb) - colSums(tb))[-K]
  S <- -(tb + t(tb))[-K, -K, drop = FALSE]
  diag(S) <- (rowSums(tb) + colSums(tb) - 2 * diag(tb))[-K]
  stat <- as.numeric(t(d) %*% solve(S) %*% d)
  list(table = tb, statistic = stat, df = K - 1, p = pchisq(stat, K - 1, lower.tail = FALSE))
}
weighted_kappa <- function(a, b, levels = 1:5) {
  tb <- table(factor(a, levels), factor(b, levels)); n <- sum(tb); K <- length(levels)
  W <- 1 - outer(seq_len(K), seq_len(K), function(i, j) (i - j)^2) / (K - 1)^2
  po <- sum(W * tb) / n; pe <- sum(W * outer(rowSums(tb), colSums(tb))) / n^2
  (po - pe) / (1 - pe)
}
paired_tests <- function(self, official) {
  gap <- self - official
  set.seed(1)
  boot <- replicate(4000, mean(sample(gap, replace = TRUE)))
  list(n = length(gap), mean_gap = mean(gap), boot_ci = quantile(boot, c(.025, .975)),
       share_over = mean(gap > 0), share_under = mean(gap < 0), share_same = mean(gap == 0),
       wilcoxon = wilcox.test(self, official, paired = TRUE, alternative = "greater", exact = FALSE),
       sign = binom.test(sum(gap > 0), sum(gap != 0), alternative = "greater"),
       stuart_maxwell = stuart_maxwell(self, official),
       kappa_w = weighted_kappa(self, official))
}

# 迴歸校準：把「不含共變數的後驗」換成「以共變數為先驗平均的後驗」 ------------
# 理由：實力模型的先驗 θ_i ~ N(μ_主場, σ²) 沒用到性別、球齡；但球齡跟實力有關，
# 收縮方向會跟球齡相關，導致球齡係數偏誤。正確作法是先驗也要條件在序位迴歸的共變數上。
#   (1) 由後驗還原「只靠比賽的估計」raw_i 與其變異 v_i（精確度相減）
#   (2) 經驗貝氏：raw_i ~ N(X_i γ, τ² + v_i)，最大概似估 γ、τ²
#   (3) 新後驗：z_i | 資料 ~ N(m_i + w_i (raw_i − m_i), w_i v_i)，w_i = τ²/(τ² + v_i)
unshrink <- function(post_mean, post_sd, prior_mean, prior_sd) {
  prec <- pmax(1 / post_sd^2 - 1 / prior_sd^2, 1e-6)
  v <- 1 / prec
  list(raw = v * (post_mean / post_sd^2 - prior_mean / prior_sd^2), v = v)
}
eb_recalibrate <- function(raw, v, X) {
  X <- as.matrix(X)
  nll <- function(par) {
    g <- par[-length(par)]; t2 <- exp(2 * par[length(par)])
    s2 <- t2 + v; 0.5 * sum(log(s2) + (raw - X %*% g)^2 / s2)
  }
  st <- c(qr.solve(X, raw), log(0.7))
  opt <- optim(st, nll, method = "BFGS")
  g <- opt$par[-length(opt$par)]; t2 <- exp(2 * opt$par[length(opt$par)])
  m <- as.numeric(X %*% g); w <- t2 / (t2 + v)
  list(z = m + w * (raw - m), se_z = sqrt(w * v), gamma = g, tau = sqrt(t2))
}
