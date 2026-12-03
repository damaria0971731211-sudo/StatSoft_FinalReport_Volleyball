# 確認性重跑 第 2 步：每份資料用本專題的跨館階層模型（自報先驗＋球館隨機效果）估實力
# 輸入：01_make_data.sh 產生的 rep0001…rep1000；輸出：每份一個 ratings.csv
# 用法：REPS=/path/to/reps CORES=4 Rscript 02_fit_ratings.R
here <- normalizePath(dirname(sub("--file=", "", grep("--file=", commandArgs(FALSE), value = TRUE))))
rdir <- file.path(here, "..", "r-rating-model")
old <- setwd(rdir); source("R/rating_model.R"); source("R/platform_model.R"); source("R/read_platform_sim.R"); setwd(old)
REPS <- Sys.getenv("REPS", "/tmp/confirmatory_reps"); CORES <- as.integer(Sys.getenv("CORES", "4"))
dirs <- sort(Sys.glob(file.path(REPS, "rep*")))
dirs <- dirs[file.exists(file.path(dirs, "done"))]
fit_one <- function(d) {
  out <- file.path(d, "ratings.csv")
  if (file.exists(out)) return("skip")
  ps <- read_platform_sim(d)
  f <- fit_platform_model(ps$games, ps$players[, c("player", "home_venue", "level")], use_venue = TRUE)
  write.csv(f$ratings[, c("player", "theta", "se", "sets", "n_venues")], out, row.names = FALSE)
  "ok"
}
res <- parallel::mclapply(dirs, function(d) tryCatch(fit_one(d), error = function(e) conditionMessage(e)), mc.cores = CORES)
tab <- table(unlist(res)); print(tab)
