# =============================================================================
# 切點敏感度分析：官方級距換不同切法，結論會不會變？
#   級寬 W 取德甲 12 個聯賽×球季中「隊伍實力 SD × 2」的最小、四分位、平均、最大值，
#   另加舊版百分位切點（−1.2, −0.4, 0.4, 1.2）當對照。
# =============================================================================
DIR <- Sys.getenv("VOLLEY_PLATFORM_DIR", "../volley-sim/platform")
RR <- Sys.getenv("RATING_MODEL_DIR", "../r-rating-model")
source(file.path(RR, "R/rating_model.R"))
for (f in c("read_platform", "venue_rating", "self_report_model", "pipeline")) source(sprintf("R/%s.R", f))
sg <- readRDS(file.path(RR, "results", "bundesliga.rds"))$sigma$sigma
Ws <- 2 * c(最小 = min(sg), 第一四分位 = unname(quantile(sg, .25)), 平均 = mean(sg),
            第三四分位 = unname(quantile(sg, .75)), 最大 = max(sg))
runs <- c(lapply(Ws, function(w) analyze_platform(DIR, W = w)),
          list(舊版百分位 = analyze_platform(DIR, cuts_fixed = OFFICIAL_CUTS)))
row <- function(nm, r) {
  cf <- r$m_full$coef; g <- function(t, k) cf[cf$term == t, k]
  data.frame(切法 = nm, W = if (nm == "舊版百分位") NA else r$W,
             差一級25分局勝率 = if (nm == "舊版百分位") NA else set_win_prob(r$W),
             切點 = paste(sprintf("%.2f", r$cuts), collapse = " / "),
             平均差距 = r$paired$mean_gap, 報高比例 = r$paired$share_over, 報低比例 = r$paired$share_under,
             Wilcoxon_p = r$paired$wilcoxon$p.value, 真值平均差距 = r$truth$paired_oracle$mean_gap,
             截距 = g("intercept", "estimate"), 截距_p = g("intercept", "p"),
             男性_p = g("male", "p"), 球齡_p = g("years_c", "p"), check.names = FALSE)
}
tab <- do.call(rbind, Map(row, names(runs), runs))
saveRDS(tab, "results/cut_sensitivity.rds")
write.csv(tab, "results/cut_sensitivity.csv", row.names = FALSE)
print(tab, digits = 3, row.names = FALSE)
