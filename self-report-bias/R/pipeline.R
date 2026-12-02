# 整條分析流程：讀資料 → 估實力 → 官方尺度 → 配對檢定 → 序位 probit →（有真值時）驗證
analyze_platform <- function(dir, W = level_width_bundesliga(), cuts_fixed = NULL) {
  dat <- read_platform(dir)
  fit0 <- fit_venue_rating(dat$games, dat$players)                          # 先驗只有主場
  fit <- fit_venue_rating(dat$games, dat$players, covars = c("male", "years"))  # 先驗含性別、球齡
  r <- fit$ratings
  pl <- dat$players[match(r$player, dat$players$player), ]
  off <- to_official(r$theta, r$se)
  X <- make_X(pl)
  r0 <- fit0$ratings[match(r$player, fit0$ratings$player), ]
  off0 <- to_official(r0$theta, r0$se)
  pl$z_venue_prior <- off0$z; pl$se_venue_prior <- off0$se_z
  pl$z <- off$z; pl$se_z <- off$se_z; pl$sets <- r$sets
  cuts <- if (is.null(cuts_fixed)) make_cuts(pl$z, off$pop_sd, W) else cuts_fixed
  pl$official <- official_level(pl$z, cuts)
  pl$p_over <- p_overstate(pl$level, pl$z, pl$se_z, cuts)

  # (3) 配對檢定 ---------------------------------------------------------------
  pt <- paired_tests(pl$level, pl$official)
  grp <- list(
    gender = wilcox.test(I(level - official) ~ male, data = pl, exact = FALSE),
    years  = cor.test(pl$level - pl$official, pl$years, method = "spearman", exact = FALSE),
    venue  = kruskal.test(I(level - official) ~ venue, data = pl))

  # (4) 序位 probit ------------------------------------------------------------
  m_full  <- fit_oprobit_me(pl$level, pl$z, pl$se_z, X, cuts)
  m_naive <- fit_oprobit_me(pl$level, pl$z_venue_prior, 0 * pl$se_z, X, cuts)  # 未校準且忽略測量誤差
  m_int   <- fit_oprobit_me(pl$level, pl$z, pl$se_z, X[, "intercept", drop = FALSE], cuts, free_lambda = FALSE)
  # 敏感度分析：排除自由球員（模擬引擎中自由球員的實力不影響比分，估計實力幾乎沒有資訊）
  keep <- pl$position != "自由"
  m_nolib <- fit_oprobit_me(pl$level[keep], pl$z[keep], pl$se_z[keep], X[keep, , drop = FALSE], cuts)
  # 球員自己「心中的切點」：切點自由估計（λ=1），和官方切點比較
  m_free <- fit_oprobit_freecuts(pl$level, pl$z, pl$se_z)
  lrt <- 2 * (m_full$loglik - m_int$loglik)
  lrt_df <- nrow(m_full$coef) - nrow(m_int$coef)

  # (5) 真值驗證 ----------------------------------------------------------------
  truth <- NULL
  if (!is.null(dat$truth)) {
    tp <- dat$truth$players
    th <- tp$true_theta[match(pl$player, tp$player_id)]
    # (a) 生成尺度：真實 θ、模擬器切點 → 應找回生成參數（驗證程式）
    cfg <- dat$truth$config$self_report_bias
    m_gen <- fit_oprobit_me(pl$level, th, 0 * th, X, cuts = unlist(cfg$level_cuts))
    # (b) 官方 z 尺度下的「真值」：用真實 θ 標準化後跑同一模型（oracle）
    zt <- (th - mean(th)) / sd(th)
    # 官方切點同一套規則：中位數 + 同樣的級寬（SD 單位）
    cuts_t <- if (is.null(cuts_fixed)) median(zt) + (cuts - median(pl$z)) else cuts_fixed
    m_oracle <- fit_oprobit_me(pl$level, zt, 0 * zt, X, cuts_t)
    pl$true_z <- zt; pl$true_official <- official_level(zt, cuts_t)
    gen <- c(intercept = cfg$b0 + cfg$alpha$V01, male = cfg$b_male, years_c = cfg$b_years,
             venue_V02 = cfg$alpha$V02 - cfg$alpha$V01, venue_V03 = cfg$alpha$V03 - cfg$alpha$V01,
             venue_V04 = cfg$alpha$V04 - cfg$alpha$V01, b_skill = cfg$b_skill, sigma = cfg$sd)
    truth <- list(gen = gen, m_gen = m_gen, m_oracle = m_oracle, sd_theta = sd(th),
                  cor_z = cor(pl$z, zt), agree_level = mean(pl$official == pl$true_official),
                  paired_oracle = paired_tests(pl$level, pl$true_official),
                  theta = th)
  }

  res <- list(players = pl, venue = fit$venue, sigma_rating = fit$sigma, pop_sd = off$pop_sd,
              n_games = nrow(dat$games), paired = pt, group = grp,
              m_full = m_full, m_naive = m_naive, m_nolib = m_nolib, m_int = m_int, lrt = lrt, lrt_df = lrt_df,
              truth = truth, data_dir = dir, cuts = cuts, W = W, m_free = m_free)
  res
}
