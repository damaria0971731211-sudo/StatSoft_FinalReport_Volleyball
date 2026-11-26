# =============================================================================
# 自報程度偏誤：套用到多球館平台模擬資料（預設種子 20261126、150 人、8 週）
#   VOLLEY_PLATFORM_DIR 預設 ../volley-sim/platform
# =============================================================================
DIR <- Sys.getenv("VOLLEY_PLATFORM_DIR", "../volley-sim/platform")
RR <- Sys.getenv("RATING_MODEL_DIR", "../r-rating-model")
source(file.path(RR, "R/rating_model.R"))
for (f in c("read_platform", "venue_rating", "self_report_model", "pipeline")) source(sprintf("R/%s.R", f))

res <- analyze_platform(DIR)
dir.create("results", showWarnings = FALSE); dir.create("output", showWarnings = FALSE)
saveRDS(res, "results/platform.rds")
pl <- res$players
out <- pl[, c("player", "venue", "male", "years", "sets", "level", "z", "se_z", "official", "p_over")]
names(out)[names(out) == "level"] <- "self_level"
write.csv(out[order(-out$p_over), ], "output/self_report_check.csv", row.names = FALSE)

pt <- res$paired
sink("results/platform_log.txt", split = TRUE)
cat("資料", DIR, "：局數", res$n_games, "、球員", nrow(pl), "\n")
cat(sprintf("平均差距 %.2f 級（95%% bootstrap %.2f–%.2f）；高估 %.0f%%、低估 %.0f%%\n",
            pt$mean_gap, pt$boot_ci[1], pt$boot_ci[2], 100 * pt$share_over, 100 * pt$share_under))
cat(sprintf("Wilcoxon 符號等級 p=%.2g；符號檢定 p=%.2g；Stuart–Maxwell χ²=%.1f p=%.2g；加權 kappa %.2f\n",
            pt$wilcoxon$p.value, pt$sign$p.value, pt$stuart_maxwell$statistic, pt$stuart_maxwell$p, pt$kappa_w))
cat("分組（無母數）p 值：\n"); print(sapply(res$group, function(x) x$p.value))
cat("--- 含測量誤差的序位 probit ---\n"); print(res$m_full$coef, digits = 3)
cat(sprintf("概似比檢定（所有偏誤因素＝0）：χ²=%.1f, df=%d, p=%.2g\n", res$lrt, res$lrt_df,
            pchisq(res$lrt, res$lrt_df, lower.tail = FALSE)))
cat("--- 敏感度：排除自由球員 ---\n"); print(res$m_nolib$coef[, 1:4], digits = 3)
cat("--- 對照：先驗不含性別球齡、且忽略測量誤差 ---\n"); print(res$m_naive$coef[, 1:3], digits = 3)
if (!is.null(res$truth)) {
  tr <- res$truth
  cat("--- 驗證 A：真 θ、模擬器切點（應找回生成參數）---\n")
  print(cbind(tr$m_gen$coef[, 1:3], truth_gen = tr$gen[tr$m_gen$coef$term]), digits = 3)
  cat("--- 驗證 B：真 θ、官方尺度（oracle）---\n"); print(tr$m_oracle$coef[, 1:3], digits = 3)
  cat(sprintf("估計 z 與真 z 相關 %.2f；官方級完全一致 %.0f%%；oracle 平均差距 %.2f 級\n",
              tr$cor_z, 100 * tr$agree_level, tr$paired_oracle$mean_gap))
}
cat("--- 球館水準（相對 V01，logit 尺度）---\n"); print(res$venue)
sink()
