# 跨館實力估計（不使用自報程度，避免循環論證）
#   θ_i = μ_{home(i)} + u_i,  u_i ~ N(0, σ²),  μ_v ~ N(0, 10²)（近乎平坦）
# 球館水準 μ_v 只靠「跨館出賽」的球員連結；σ 以 Laplace 邊際概似估計。
# 重用 r-rating-model 的 build_design()/fit_map()：把「球館欄」放進原本給搭檔用的 Z，
# 並把 τ 固定為 10，等於球館效果幾乎不收縮。
fit_venue_rating <- function(games, players, covars = NULL, tau_venue = 10) {
  d <- build_design(games, NULL)
  home <- players$venue[match(d$ids, players$player)]
  vs <- sort(unique(home))
  Hm <- Matrix::sparseMatrix(i = seq_along(home), j = match(home, vs), x = 1,
                             dims = c(length(home), length(vs)), dimnames = list(NULL, vs))
  # 先驗平均可再加上共變數（例如性別、球齡）：θ_i = μ_主場 + c_i'γ + u_i。
  # 後面的序位迴歸若含這些共變數，實力的先驗也必須含（迴歸校準的條件），否則係數會偏。
  if (length(covars)) {
    C0 <- as.matrix(players[match(d$ids, players$player), covars, drop = FALSE])
    C0 <- scale(C0, scale = FALSE)
    Hm <- cbind(Hm, Matrix::Matrix(C0, sparse = TRUE))
  }
  d$Z <- d$X %*% Hm
  obj <- function(ls) -fit_map(d, exp(ls), tau_venue, use_level = FALSE, use_pairs = TRUE,
                               use_size = TRUE)$lml
  sigma <- exp(optimize(obj, log(c(0.02, 5)))$minimum)
  f <- fit_map(d, sigma, tau_venue, use_level = FALSE, use_pairs = TRUE, use_size = TRUE)
  p <- length(d$ids); V <- ncol(Hm); nv <- length(vs)
  # θ = A u，A = [0 0 I H]
  A <- cbind(Matrix::Matrix(0, p, 2), Matrix::Diagonal(p), Hm)
  Sig <- solve(f$H)
  # 整體位置不可識別（μ 平坦），只用「相對全體平均」的實力：θ_i − mean(θ)
  C <- Matrix::Diagonal(p) - Matrix::Matrix(1 / p, p, p)
  B <- C %*% A
  theta <- as.numeric(B %*% f$u)
  se <- sqrt(pmax(Matrix::diag(B %*% Sig %*% Matrix::t(B)), 0))
  sets <- as.numeric(Matrix::colSums(d$X != 0))
  # 每位球員先驗平均（同樣以全體平均為 0）：μ_主場 − mean(θ)
  prior_mean <- as.numeric(Hm %*% tail(f$u, V)) - mean(as.numeric(A %*% f$u))
  iv <- (p + 3):(p + 2 + nv)
  mu <- f$u[iv]; Smu <- as.matrix(Sig[iv, iv])
  list(ratings = data.frame(player = d$ids, theta = theta, se = se, sets = sets, prior_mean = prior_mean,
                            home = home, stringsAsFactors = FALSE),
       venue = data.frame(venue = vs, mu_vs_first = mu - mu[1],
                          se = sqrt(pmax(diag(Smu) + Smu[1, 1] - 2 * Smu[, 1], 0))),
       sigma = sigma, delta = f$u[2])
}
