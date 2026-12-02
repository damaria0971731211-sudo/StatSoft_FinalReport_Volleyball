# =============================================================================
# 把 08–11 的結果整理成網站用的 assets/results.js（網站上的數字都從這裡來）
# 需要先跑：08_baselines.R、09_model_checks.R、10_mcmc_ppc.R、11_placement.R
# 另外讀 python-team-split/results/summary.json（主問題指標 ②）
# =============================================================================
suppressMessages(library(jsonlite))
OUT <- Sys.getenv("SITE_RESULTS", "../assets/results.js")
b3 <- readRDS("results/baselines.rds"); mc <- readRDS("results/model_checks.rds")
b5 <- readRDS("results/mcmc_ppc.rds"); b6 <- readRDS("results/placement.rds")
py <- fromJSON("../python-team-split/results/summary.json")

f <- function(x, d = 2) gsub("-", "−", formatC(x, format = "f", digits = d), fixed = TRUE)
sgn <- function(x, d = 2) paste0(ifelse(x >= 0, "＋", "−"), f(abs(x), d))
rng <- function(lo, hi, d = 2) paste0(f(lo, d), "～", f(hi, d))
pc <- function(x, d = 0) paste0(f(100 * x, d), "%")
t <- list(updated = format(Sys.Date()))

# ---- 主問題 ----
pl <- b3$platform
sp_m <- pl$spearman[pl$method == "本專題_階層模型"]; sp_s <- pl$spearman[pl$method == "只看自報"]
rs <- b3$replicate_summary; rself <- rs[rs$method == "只看自報", ]
t$sp_model <- f(sp_m); t$sp_self <- f(sp_s); t$sp_diff_main <- sgn(sp_m - sp_s)
t$sp_diff_reps <- paste0(sgn(rself$d_spearman), "（", rng(rself$d_sp_lo, rself$d_sp_hi), "）")
t$sp_diff_reps_short <- f(rself$d_spearman)
mm <- py$comparisons[["評分最佳化 − 自報程度蛇形"]]$mean_margin
gate <- list(sp = list(mean = rself$d_spearman, lo = rself$d_sp_lo, hi = rself$d_sp_hi,
                       note = sprintf("%d 份模擬資料，評分 %s、自報 %s", rself$reps, f(rs$spearman[rs$method == "本專題_階層模型"]), f(rself$spearman))),
             margin = list(mean = mm$mean_diff, lo = mm$ci95[1], hi = mm$ci95[2],
                           note = sprintf("配對 %s 晚模擬", format(py$n_nights, big.mark = ","))))

# ---- 基準比較 ----
lab <- c("本專題_階層模型" = "本專題：階層模型", "本專題_線上更新" = "本專題：每局即時更新",
         "elo_rally_自報起點" = "Elo 每球版＋自報起點", "elo_set_自報起點" = "Elo 每局版＋自報起點",
         "glicko_自報起點" = "Glicko＋自報起點", "只看自報" = "只看自報",
         "elo_rally" = "Elo 每球版", "elo_set" = "Elo 每局版", "glicko" = "Glicko")
grp <- function(m) ifelse(grepl("^本專題", m), "ours", ifelse(m == "只看自報", "self", "base"))
rt <- b3$replicates
baseline <- do.call(rbind, lapply(split(rt, rt$method), function(x) {
  n <- nrow(x); se <- sd(x$spearman) / sqrt(n); q <- qt(0.975, n - 1)
  data.frame(method = x$method[1], label = lab[[x$method[1]]], group = grp(x$method[1]),
             mean = mean(x$spearman), lo = mean(x$spearman) - q * se, hi = mean(x$spearman) + q * se,
             log_loss = mean(x$log_loss))
}))
baseline <- baseline[order(-baseline$mean), ]
best_base <- rs[rs$method == "elo_rally_自報起點", ]
t$b3_best_gap <- f(best_base$d_spearman)
t$b3_wins <- sprintf("%d／%d", round(min(rs$model_wins[rs$method != "本專題_階層模型"]) * rself$reps), rself$reps)
bb <- b3$bundesliga_boot
pick <- function(k) bb[grepl(paste0("− ", k, "$"), bb$comparison), ]
g <- pick("glicko"); e <- pick("elo_set")
t$b3_bl_glicko <- paste0(f(-g$diff, 3), "（", rng(-g$upper, -g$lower, 3), "）")
t$b3_bl_elo <- paste0(f(-e$diff, 3), "（", rng(-e$upper, -e$lower, 3), "）")
blab <- c("本專題_無收縮" = "本專題（不收縮）", "本專題_經驗貝氏" = "本專題（經驗貝氏）", glicko = "Glicko",
          elo_rally = "Elo 每球版", elo_set = "Elo 每局版")
bundes <- transform(b3$bundesliga, label = unname(blab[method]))

# ---- 模型拆解（交叉驗證）----
cmp <- mc$cv_compare
alab <- c("M1_只看自報" = "只看自報", "M2_只看比賽" = "只看比賽", "M3_自報先驗" = "比賽＋自報起點",
          "M4_完整階層模型" = "完整模型（再加球館）")
ablation <- data.frame(label = unname(alab[cmp$model]), mean = cmp$diff_vs_M4_per1000, lo = cmp$lo, hi = cmp$hi,
                       ref = cmp$model == "M4_完整階層模型",
                       note = ifelse(cmp$model == "M4_完整階層模型", "比較基準",
                                     sprintf("%d 份資料中完整模型較好的有 %d 份", cmp$datasets, round(cmp$M4_better_share * cmp$datasets))))
ablation <- ablation[order(-ablation$mean), ]
m3 <- cmp[cmp$model == "M3_自報先驗", ]
t$b4_m3 <- paste0(f(m3$diff_vs_M4_per1000), "（", rng(m3$lo, m3$hi), "）")

# ---- 校準 ----
rel <- mc$reliability
calib <- data.frame(pred = rel$mean_pred, obs = rel$obs_rate, lo = rel$lo, hi = rel$hi, n = rel$n)
calib <- calib[calib$n >= 30, ]
ps <- mc$post_summary
t$b2_hit <- pc(ps[["truly_above_given_p_ge_0.8"]]); t$b2_mean <- pc(ps[["mean_prob_given_p_ge_0.8"]])
t$b2_cov <- pc(ps[["coverage95"]])
br <- mc$brier
t$b2_brier <- f(br[["brier"]], 3); t$b2_rel <- f(br[["reliability"]], 3)
t$b2_res <- f(br[["resolution"]], 3); t$b2_unc <- f(br[["uncertainty"]], 3)

# ---- HMC 與後驗預測檢查 ----
cv <- setNames(b5$compare$value, b5$compare$quantity)
t$b5_cor <- { x <- cv[["實力點估計的相關"]]; if (x > 0.999) "高於 0.999" else f(x, 3) }
t$b5_sd <- pc(abs(1 - cv[["後驗標準差比（Laplace ÷ HMC）中位數"]]))
t$b5_sv <- rng(cv[["sigma_v：HMC 95% 區間下限"]], cv[["sigma_v：HMC 95% 區間上限"]])
dg <- b5$diagnostics
t$b5_diag <- sprintf("4 條鏈、每條 %s 次抽樣；最大 split R-hat %s、最小有效樣本數 %s（最慢的是各館平均實力的參數）；接受率 %s",
                     format(nrow(b5$sigma_draws) / 4, big.mark = ","), f(max(dg$rhat, na.rm = TRUE), 3),
                     format(round(min(dg$ess, na.rm = TRUE)), big.mark = ","), paste(f(b5$accept), collapse = "、"))
pb <- b5$ppc_bundesliga; pp <- b5$ppc_platform
fm <- function(stat, x) if (grepl("比例", stat)) pc(x, 1) else f(x)
ppc <- data.frame(stat = sub("deuce比例", "deuce 比例", pb$stat),
                  bl_obs = mapply(fm, pb$stat, pb$observed), bl_rep = paste0(mapply(fm, pb$stat, pb$rep_mean), "（", mapply(fm, pb$stat, pb$rep_lo), "～", mapply(fm, pb$stat, pb$rep_hi), "）"),
                  pl_obs = mapply(fm, pp$stat, pp$observed), pl_rep = paste0(mapply(fm, pp$stat, pp$rep_mean), "（", mapply(fm, pp$stat, pp$rep_lo), "～", mapply(fm, pp$stat, pp$rep_hi), "）"))
t$b5_bl_obs <- f(pb$observed[pb$stat == "平均分差"]); t$b5_bl_rep <- f(pb$rep_mean[pb$stat == "平均分差"])
t$b5_bl_blow_obs <- pc(pb$observed[pb$stat == "懸殊比賽比例"]); t$b5_bl_blow_rep <- pc(pb$rep_mean[pb$stat == "懸殊比賽比例"])

# ---- 定級場 ----
cu <- b6$curve; need <- b6$sets_to_match_S1_30; d20 <- b6$rmse_diff_at_20
plab <- c("S1_隨機" = "隨機排隊", "S2_小隊老手" = "小隊＋老手", "S3_定級場" = "最佳化對手")
placement <- list(sets = sort(unique(cu$set)),
                  series = lapply(names(plab), function(s) list(label = plab[[s]], rmse = cu$rmse[cu$strategy == s][order(cu$set[cu$strategy == s])])))
t$b6_text <- sprintf(paste0("把新人排進 4 人小隊、隊友找評分穩定的老手，<b>%d 局</b>就能達到隨機排隊 %d 局的準確度；第 20 局的誤差少 %s（95%% 區間 %s）。",
                            "「挑對手讓比賽最接近五五波」的最佳化版本反而沒有比較好（要 %d 局）：它依據的是有誤差的評分，挑到的對手常常剛好是被估錯的人。所以定級場用簡單規則就夠了。"),
                     need[["S2_小隊老手"]], 30L, f(-d20["S2 − S1", "diff"], 3),
                     rng(-d20["S2 − S1", 3], -d20["S2 − S1", 2], 3), need[["S3_定級場"]])

res <- list(t = t, gate = gate, baseline = baseline, bundes = bundes, ablation = ablation,
            calib = calib, ppc = ppc, placement = placement)
writeLines(paste0("/* 由 r-rating-model/analysis/12_export_site.R 產生，請勿手改 */\nwindow.RESULTS = ",
                  toJSON(res, auto_unbox = TRUE, digits = 5, dataframe = "rows"), ";"), OUT, useBytes = TRUE)
cat("寫出", OUT, "\n")
