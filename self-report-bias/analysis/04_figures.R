# 報告用圖（PNG）。需先跑 01、02、03。
suppressPackageStartupMessages(library(ggplot2))
FONT <- "WenQuanYi Zen Hei"
COL <- c("#257de0", "#f47230", "#00b894", "#f2a600")   # 類別色固定順序
th <- theme_minimal(base_family = FONT, base_size = 12) +
  theme(panel.grid.minor = element_blank(), plot.title = element_text(face = "bold"),
        legend.position = "top", plot.background = element_rect(fill = "white", colour = NA))
save <- function(p, f, w = 7, h = 4.8) ggsave(file.path("figures", f), p, width = w, height = h, dpi = 150)
dir.create("figures", showWarnings = FALSE)
res <- readRDS("results/platform.rds"); pl <- res$players

# 圖 1：自報級 × 官方級 交叉表 -------------------------------------------------
tb <- as.data.frame(table(自報 = factor(pl$level, 1:5), 官方 = factor(pl$official, 1:5)))
tb$side <- ifelse(as.integer(tb$自報) > as.integer(tb$官方), "高估",
                  ifelse(as.integer(tb$自報) < as.integer(tb$官方), "低估", "一致"))
p1 <- ggplot(tb, aes(官方, 自報, fill = Freq)) +
  geom_tile(colour = "white", linewidth = 1.5) +
  geom_text(aes(label = ifelse(Freq > 0, Freq, ""), colour = Freq > max(Freq) * .55), family = FONT, size = 4) +
  scale_colour_manual(values = c("#191919", "white"), guide = "none") +
  scale_fill_gradient(low = "#e8f1fc", high = "#0b4f9c", name = "人數") +
  geom_abline(slope = 1, intercept = 0, linetype = 2, colour = "#666666") +
  labs(title = "自報程度 vs 比賽估出的官方程度",
       subtitle = sprintf("對角線以上 = 自報較高（%d%%），以下 = 自報較低（%d%%）",
                          round(100 * res$paired$share_over), round(100 * res$paired$share_under)),
       x = "官方級（由比分估計）", y = "自報級") + th + coord_equal()
save(p1, "fig1_crosstab.png", 6, 5.6)

# 圖 2：係數圖（估計 vs oracle vs 生成真值） ------------------------------------
tr <- res$truth
keep <- c("intercept", "male", "years_c", "b_skill")
lab <- c(intercept = "整體高估（截距）", male = "男性額外高估", years_c = "球齡每多 1 年", b_skill = "實力斜率 b_skill")
cf <- rbind(cbind(res$m_full$coef, 來源 = "由比分估實力（本方法）"),
            cbind(res$m_nolib$coef, 來源 = "同上，排除自由球員"),
            cbind(tr$m_oracle$coef, 來源 = "用真實實力（oracle）"))
cf <- cf[cf$term %in% keep, ]
truth_off <- tr$gen; truth_off["b_skill"] <- (1 + tr$gen["b_skill"]) * tr$sd_theta - 1
tv <- data.frame(term = keep, v = truth_off[keep])
cf$term <- factor(lab[cf$term], rev(lab)); tv$term <- factor(lab[tv$term], rev(lab))
cf$來源 <- factor(cf$來源, unique(cf$來源))
p2 <- ggplot(cf, aes(estimate, term, colour = 來源)) +
  geom_vline(xintercept = 0, colour = "#999999") +
  geom_errorbarh(aes(xmin = lower, xmax = upper), height = 0, linewidth = 0.8,
                 position = position_dodge(width = 0.6)) +
  geom_point(size = 2.6, position = position_dodge(width = 0.6)) +
  scale_colour_manual(values = COL[1:3], name = NULL) +
  labs(title = "序位 probit 係數與 95% 信賴區間（官方尺度）", subtitle = "綠色 = 用真實實力（模擬才知道）算出的參考值；150 人、單一資料集",
       x = "對自認實力的影響（單位：官方 SD）", y = NULL) + th +
  guides(colour = guide_legend(nrow = 2))
save(p2, "fig2_coefficients.png", 7.5, 4.8)

# 圖 3：每位球員「自報高於官方」的後驗機率 ------------------------------------
pl$判定 <- cut(pl$p_over, c(-1, .2, .8, 2), c("大致相符（< 20%）", "不確定", "很可能高估（> 80%）"))
p3 <- ggplot(pl, aes(sets, p_over, colour = 判定)) +
  geom_hline(yintercept = c(.2, .8), linetype = 3, colour = "#999999") +
  geom_point(size = 2.4, alpha = .85) +
  scale_colour_manual(values = c(COL[3], "#9c9c9c", COL[2]), name = NULL) +
  labs(title = "平台可以告訴每位球員：「你可能報高了」的機率",
       subtitle = sprintf("很可能高估 %d 人，其中 %.0f%% 用真值核對確實報高；不確定 %d 人",
                          sum(pl$p_over > .8), 100 * mean((pl$level > pl$true_official)[pl$p_over > .8]),
                          sum(pl$p_over >= .2 & pl$p_over <= .8)),
       x = "累積局數", y = "P(自報 > 官方級 | 比賽資料)") + th
save(p3, "fig3_p_overstate.png", 7, 4.6)

# 圖 4：檢定力曲線 -------------------------------------------------------------
if (file.exists("results/power_grid.rds")) {
  pg <- readRDS("results/power_grid.rds")$power
  pg <- pg[pg$term %in% c("intercept", "male", "years_c", "b_skill") & pg$a > 0, ]
  pg$term <- factor(lab[pg$term], lab); pg$局數 <- factor(paste0("每人 ", pg$g, " 局"), paste0("每人 ", sort(unique(pg$g)), " 局"))
  p5 <- ggplot(pg, aes(N, power, colour = 局數)) +
    geom_hline(yintercept = .8, linetype = 2, colour = "#999999") +
    geom_line(linewidth = 0.9) + geom_point(size = 2) +
    facet_wrap(~term, nrow = 2) + scale_x_log10(breaks = c(100, 300, 1000, 4000)) +
    scale_y_continuous(labels = scales::percent, limits = c(0, 1)) +
    scale_colour_manual(values = COL, name = NULL) +
    labs(title = "要多少球員才偵測得到？（檢定力，α = 0.05）", subtitle = "虛線 = 80% 檢定力；含跨館連結誤差",
         x = "平台球員人數（對數尺度）", y = "檢定力") + th
  save(p5, "fig4_power.png", 8, 6)
}
cat("figures done\n")

# 圖 5：整條流程 50 次重複：每個檢定「抓得到」vs「誤報」 ------------------------
if (file.exists("results/pipeline_replicates.rds")) {
  rp <- readRDS("results/pipeline_replicates.rds"); ts <- rp$tests; cf <- rp$coef
  w <- "估計實力＋測量誤差"
  rate <- function(cell, term) { x <- cf[cf$cell == cell & cf$who == w & cf$term == term, ]; mean(x$p < .05) }
  rows <- list(
    c("整體高估：Wilcoxon 符號等級", mean(ts$p_wilcoxon[ts$cell == "default"] < .05), mean(ts$p_wilcoxon[ts$cell == "null"] < .05)),
    c("整體高估：probit 截距", rate("default", "intercept"), rate("null", "intercept")),
    c("自報與官方分布不同：Stuart–Maxwell", mean(ts$p_stuart[ts$cell == "default"] < .05), mean(ts$p_stuart[ts$cell == "null"] < .05)),
    c("男性高估較多：probit", rate("default", "male"), rate("null", "male")),
    c("球齡越長越少高估：probit", rate("default", "years_c"), rate("null", "years_c")),
    c("越弱越高估：probit b_skill", rate("default", "b_skill"), rate("null", "b_skill")),
    c("越弱越高估：簡單 Spearman", mean(ts$p_naive_dk[ts$cell == "default"] < .05), mean(ts$p_naive_dk[ts$cell == "null"] < .05)))
  d6 <- do.call(rbind, lapply(rows, function(r) data.frame(檢定 = r[1], 情境 = c("有偏誤（應該抓到）", "無偏誤（不該抓到）"),
                                                          率 = as.numeric(r[2:3]))))
  d6$檢定 <- factor(d6$檢定, rev(sapply(rows, `[`, 1)))
  p6 <- ggplot(d6, aes(率, 檢定, colour = 情境)) +
    geom_vline(xintercept = c(.05, .8), linetype = 2, colour = "#bbbbbb") +
    geom_line(aes(group = 檢定), colour = "#cccccc", linewidth = 1) +
    geom_point(size = 3.2) + scale_colour_manual(values = COL[1:2], name = NULL) +
    scale_x_continuous(labels = scales::percent, limits = c(0, 1)) +
    labs(title = "整條流程重複 50 次：各檢定 p < 0.05 的比例",
         subtitle = "150 人、8 週；藍點越右越好（檢定力），橘點應在 5% 附近（型一錯誤）",
         x = NULL, y = NULL) + th
  save(p6, "fig5_replicates.png", 8, 4.6)
}
cat("fig6 done\n")

# 圖 6：切點敏感度 -------------------------------------------------------------
if (file.exists("results/cut_sensitivity.rds")) {
  cs <- readRDS("results/cut_sensitivity.rds")
  cs$label <- ifelse(is.na(cs$W), "舊版百分位（對照）",
                     sprintf("%s：W=%.2f（差一級勝率 %.0f%%）", cs$切法, cs$W, 100 * cs$差一級25分局勝率))
  cs$label <- factor(cs$label, rev(cs$label))
  d7 <- rbind(data.frame(label = cs$label, v = cs$平均差距, 來源 = "由比分估計"),
              data.frame(label = cs$label, v = cs$真值平均差距, 來源 = "用真實實力（參考）"))
  p7 <- ggplot(d7, aes(v, label, colour = 來源)) +
    geom_vline(xintercept = 0, colour = "#999999") +
    geom_point(size = 3.2, position = position_dodge(width = .45)) +
    scale_colour_manual(values = c("由比分估計" = COL[1], "用真實實力（參考）" = COL[3]), name = NULL) +
    scale_x_continuous(limits = c(0, .8)) +
    labs(title = "換切法，自報平均高出的級數幾乎不變",
         subtitle = "W = 一級的寬度，取自德甲 12 個聯賽×球季的實力分散（最小到最大）",
         x = "自報級 − 官方級（平均）", y = NULL) + th
  save(p7, "fig6_cut_sensitivity.png", 8, 4)
}
