# =============================================================================
# 整條流程重複模擬（每次重新產生平台資料 → 估實力 → 檢定）
#   目的：在「實力是估出來的」真實情況下，各檢定的檢定力、型一錯誤、估計偏誤、涵蓋率
#   情境：default（150 人、8 週、跨館 10%）、null（所有自報偏誤 = 0）、
#         cross30（跨館 30%）、weeks16（16 週）、n300w16（300 人、16 週）
#   REPS（預設 50）、CORES（預設 4）可用環境變數調整。約 20–40 分鐘。
# =============================================================================
RR <- Sys.getenv("RATING_MODEL_DIR", "../r-rating-model")
SIM <- Sys.getenv("VOLLEY_SIM_DIR", "../volley-sim")
REPS <- as.integer(Sys.getenv("REPS", "50")); CORES <- as.integer(Sys.getenv("CORES", "4"))
source(file.path(RR, "R/rating_model.R"))
for (f in c("read_platform", "venue_rating", "self_report_model", "pipeline")) source(sprintf("R/%s.R", f))
library(parallel)

null_cfg <- tempfile(fileext = ".json")
writeLines(system2("python3", c("-c", shQuote(paste0(
  "import sys,json; sys.path.insert(0,'", SIM, "'); import platform_sim as p; c=p.platform_config();",
  "c.update(report_b0=0, report_b_male=0, report_b_years=0, report_b_skill=0);",
  "[v.update(alpha=0) for v in c['venues']]; print(json.dumps(c))"))), stdout = TRUE), null_cfg)

cells <- list(default = character(0), null = c("--config", null_cfg), cross30 = c("--cross", "0.3"),
              weeks16 = c("--weeks", "16"), n300w16 = c("--players", "300", "--weeks", "16"))
grid <- expand.grid(cell = names(cells), rep = seq_len(REPS), stringsAsFactors = FALSE)

one <- function(i) {
  g <- grid[i, ]; out <- file.path(tempdir(), sprintf("%s_%03d", g$cell, g$rep))
  seed <- 1000 * match(g$cell, names(cells)) + g$rep
  system2("python3", c(file.path(SIM, "platform_sim.py"), "--seed", seed, "--out", out, cells[[g$cell]]),
          stdout = FALSE, stderr = FALSE)
  r <- tryCatch(analyze_platform(out), error = function(e) NULL)
  unlink(out, recursive = TRUE)
  if (is.null(r)) return(NULL)
  tr <- r$truth; sd_t <- tr$sd_theta
  truth_off <- tr$gen; truth_off["b_skill"] <- (1 + tr$gen["b_skill"]) * sd_t - 1
  pick <- function(m, who) data.frame(cell = g$cell, rep = g$rep, who = who, m$coef[, c("term", "estimate", "se", "p")],
                                      truth = truth_off[m$coef$term], row.names = NULL)
  pl <- r$players
  naive_dk <- cor.test(pl$level - pl$official, pl$official, method = "spearman", exact = FALSE)$p.value
  list(coef = rbind(pick(r$m_full, "估計實力＋測量誤差"), pick(r$m_naive, "估計實力（忽略誤差）"),
                    pick(r$m_nolib, "估計實力＋測量誤差，排除自由球員"),
                    pick(tr$m_oracle, "真實實力 oracle")),
       tests = data.frame(cell = g$cell, rep = g$rep, n = nrow(pl), mean_sets = mean(pl$sets),
                          mean_gap = r$paired$mean_gap, mean_gap_oracle = tr$paired_oracle$mean_gap,
                          p_wilcoxon = r$paired$wilcoxon$p.value, p_sign = r$paired$sign$p.value,
                          p_stuart = r$paired$stuart_maxwell$p, kappa = r$paired$kappa_w,
                          p_gender = r$group$gender$p.value, p_years = r$group$years$p.value,
                          p_venue = r$group$venue$p.value, p_naive_dk = naive_dk,
                          p_lrt = pchisq(r$lrt, r$lrt_df, lower.tail = FALSE),
                          cor_z = tr$cor_z, agree = tr$agree_level))
}
t0 <- Sys.time()
res <- mclapply(seq_len(nrow(grid)), one, mc.cores = CORES)
ok <- !vapply(res, is.null, TRUE)
coef <- do.call(rbind, lapply(res[ok], `[[`, "coef")); tests <- do.call(rbind, lapply(res[ok], `[[`, "tests"))
saveRDS(list(coef = coef, tests = tests, cells = cells, reps = REPS, failed = sum(!ok)),
        "results/pipeline_replicates.rds")
cat("完成", sum(ok), "次（失敗", sum(!ok), "）用時", format(Sys.time() - t0), "\n")
