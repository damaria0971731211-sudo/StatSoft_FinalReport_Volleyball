# AI 協作證據包（StatSoft 期末專題：野場排球分隊）

對應課程指引的三項 AI 要求：

| 要求 | 檔案 | 狀態 |
|---|---|---|
| ≥1 個 AI skill（SKILL.md）、跑 ≥2 次含邊界案例 | `skills/balance-teams/SKILL.md`、`docs/skill-run-log.md` | 已跑 5 次（正常 2、邊界 2、手算檢核 1）；2026-12-17 從乾淨 clone 重跑，結果與紀錄一致 |
| AI agent workflow（Define→Plan→Review→Code→Test→Reflect） | `docs/agent-workflow-template.md` | 以本技能為例走完六步；Review 與 Reflect 由作者本人填寫 |
| AI 使用揭露／協作時間軸 | `../ai-log/00_階段大綱.md`（階段總覽＋揭露表）與 `../ai-log/` 各工作線紀錄 | 2026-11-26 起持續更新 |
| Vibe coding 迭代紀錄 | `../ai-log/vibe-coding-flowchart.md`（實際紀錄，流程圖 4 輪）；空白範本 `docs/vibe-coding-log-template.md` | 已有實際紀錄 |

快速重跑（只需 Python 3）：

```bash
cd skills/balance-teams
python scripts/balance_teams.py examples/normal_roster.csv --teams 5 --out runs/run1_normal --seed 115
python scripts/balance_teams.py examples/edge_dirty_roster.csv --teams 2 --out runs/run2_edge_dirty
python scripts/balance_teams.py examples/small_8_players.csv --teams 2 --out runs/run3_small_bruteforce --verify-bruteforce
python scripts/balance_teams.py examples/normal_roster.csv --teams 7 --out runs/run4_edge_too_few_players
```

技能也放在 repo 根目錄的 `.claude/skills/balance-teams/`，Claude Code 開這個 repo 時會自動載入。所有名單都是模擬資料。
