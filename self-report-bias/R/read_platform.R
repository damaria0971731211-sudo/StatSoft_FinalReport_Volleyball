# 讀取多球館平台模擬資料（repo 內 volley-sim/platform）
# 轉成評分模型的「每局一列」格式（team_a / team_b 以 ; 分隔）與球員表
read_platform <- function(dir) {
  m  <- read.csv(file.path(dir, "data", "matches.csv"), stringsAsFactors = FALSE)
  pl <- read.csv(file.path(dir, "data", "players.csv"), stringsAsFactors = FALSE)
  semi <- function(x) vapply(strsplit(x, " ", fixed = TRUE), function(v) paste(sort(v), collapse = ";"), "")
  games <- data.frame(date = m$date, session = paste(m$venue_id, m$session), game_id = m$game_id,
                      venue = m$venue_id, team_a = semi(m$players_a), team_b = semi(m$players_b),
                      score_a = m$score_a, score_b = m$score_b, stringsAsFactors = FALSE)
  players <- data.frame(player = pl$player_id, level = pl$self_level,
                        male = as.integer(pl$gender == "M"), years = pl$years_playing,
                        venue = pl$venue_home, position = pl$main_position,
                        stringsAsFactors = FALSE)
  truth <- NULL
  tf <- file.path(dir, "truth", "players_truth.csv")
  if (file.exists(tf)) {
    tp <- read.csv(tf, stringsAsFactors = FALSE)
    cfg <- jsonlite_or_null(file.path(dir, "truth", "config.json"))
    truth <- list(players = tp, config = cfg,
                  venues = read.csv(file.path(dir, "truth", "venues_truth.csv"), stringsAsFactors = FALSE))
  }
  list(games = games, players = players, truth = truth)
}
jsonlite_or_null <- function(f) if (requireNamespace("jsonlite", quietly = TRUE)) jsonlite::fromJSON(f) else NULL
