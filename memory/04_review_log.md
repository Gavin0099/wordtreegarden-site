# Review Log

## Entries

- Append review summaries and validation history here.

<!-- memory_record_projection:review-log:8fd2ac51fc86711ec86f5c90cdde71eb8e6afaee3b2be8b9836e49402ebb2b7d -->
### Canonical memory checkpoint — cli-20261220-125644

- Writer: `governance_tools.memory_record`
- Record identity: `8fd2ac51fc86711ec86f5c90cdde71eb8e6afaee3b2be8b9836e49402ebb2b7d`
- Commit binding: `fa5bfbb` (bound)
- Record: Adopted ai-governance-framework 1.3.0 (86fab1a6) as submodule at additional/ai-governance-framework; ran adopt_governance and F-7 with Codex lifecycle hooks; filled repo-specific AGENTS.md, PLAN.md, contract.yaml and memory/02_workflow.md; fixed governance-drift workflow paths.
- Validation boundary: f7_full_update dry-run final_status=full_update_completed; external_repo_readiness ready=True; governance_drift_checker severity=ok; external_repo_smoke ok=True; session_start ok=True; pre_task_check ok=True; governance_version_check verdict=compatible; build_site hub+legacy and check_site_build passed with no governance files in output.
- Next action: Owner reviews and merges the G0 PR; then rebase PR #61 (PUB-02) and resolve PR #60 conflicts per PLAN.md backlog.
- PLAN reconciliation: `updated`

<!-- memory_record_projection:review-log:cc21219b69ffc4f541bbb96e354de53f85887f509c9dfcb0a0b3858e3f35c9b2 -->
### Canonical memory checkpoint — cli-20261222-170710

- Writer: `governance_tools.memory_record`
- Record identity: `cc21219b69ffc4f541bbb96e354de53f85887f509c9dfcb0a0b3858e3f35c9b2`
- Commit binding: `ef3a37e` (bound)
- Record: SYNC-06：48 篇 contentVersion 文章的閱讀進度改可隨家庭同步，owner 於 2026-12-22 核准。舊本機進度只供接續，家長保留後才上傳。Codex 實作，Claude 複審。
- Validation boundary: 本機 Chrome：sync06_reading_cloud、funnel07、wavec_reading_ui、r11ux_family_browser（family build）、r12b 12/12、dashboard、recovery、navigation 與 Node 測試 exit 0；兩項故意破壞（取消身分重設、提前刪除舊值）均被 sync06 測試攔下。NOT CLAIMED：正式站與真實帳號。
- Next action: Owner 核准後合併並部署 family-beta，再用真實帳號驗證一篇新版文章。
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:6f62a4627b58b9c648886db4041dedaaebbf0d08e525b7408e667db7241adb13 -->
### Canonical memory checkpoint — cli-20261222-181511

- Writer: `governance_tools.memory_record`
- Record identity: `6f62a4627b58b9c648886db4041dedaaebbf0d08e525b7408e667db7241adb13`
- Commit binding: `78ba669` (bound)
- Record: 安裝提示印進英文情境短文考卷：在 pwa-install.js 集中加入三種提示的列印隱藏規則
- Validation boundary: 本機 Chrome：fix98_print_hints、en_tw07_story_exam_ui、d3b_site_pwa exit 0；換回舊 pwa-install.js 時新測試失敗。NOT CLAIMED：iPhone Safari 真機
- Next action: CI 通過且 owner 核准後合併部署
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:9fba37c9cb3d983d8ac1d9f7290987a38da9e7fff6b93c8ff60d1423a2e8fd7a -->
### Canonical memory checkpoint — cli-20261222-181504

- Writer: `governance_tools.memory_record`
- Record identity: `9fba37c9cb3d983d8ac1d9f7290987a38da9e7fff6b93c8ff60d1423a2e8fd7a`
- Commit binding: `b435e10` (bound)
- Record: 登入較慢時誤報家庭帳號載入失敗：分開 loadPending 與 loadFailed，登入完成後由事件自動恢復；身分未確認時仍拒絕讀寫
- Validation boundary: 本機 Chrome：r11ux_family_load_timeout、family_browser、r12b、sync06、funnel07、dashboard、recovery、tool_scope_unit exit 0；換回舊 bootstrap 時新測試失敗。NOT CLAIMED：正式站真實慢速登入
- Next action: CI 通過且 owner 核准後合併部署
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:f1e99138c2b6fbed56a8d465f0f28a0037d916a16dd3af9ee5826320c060007d -->
### Canonical memory checkpoint — cli-20261222-185119

- Writer: `governance_tools.memory_record`
- Record identity: `f1e99138c2b6fbed56a8d465f0f28a0037d916a16dd3af9ee5826320c060007d`
- Commit binding: `7c480e3` (bound)
- Record: READ-ART-07 第一批：六張實體閱讀插畫接入，覆蓋 27/60。Codex 製圖與實作，Claude 複審。
- Validation boundary: 本機 Chrome：hub 與 legacy 建置、check_site_build、wavec_reading_ui、library_filters、funnel07、waveb_uiux、seo、d3b_site_pwa、perf03 與 Node 測試 exit 0；六張原圖與成品 SHA-256 核對一致。NOT CLAIMED：owner 美術核准、正式站
- Next action: owner 看圖核准後合併；接著第二批六張
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:053e701487ffa665753ca0e77d1dd06d63d58ef30edcf15e10e38a95306039ae -->
### Canonical memory checkpoint — cli-20261222-191151

- Writer: `governance_tools.memory_record`
- Record identity: `053e701487ffa665753ca0e77d1dd06d63d58ef30edcf15e10e38a95306039ae`
- Commit binding: `53d24a3` (bound)
- Record: READ-ART-07 第二批：六張閱讀插畫接入，覆蓋 33/60。燈籠夜街初版缺阿嬤且露出廟（第 1 題答案），退回重畫。
- Validation boundary: 本機 Chrome：建置、check_site_build、wavec_reading_ui、library_filters、funnel07、waveb_uiux、seo、d3b_site_pwa、perf03 與 Node 測試 exit 0；六張雜湊核對一致。NOT CLAIMED：owner 美術核准、正式站
- Next action: PR 105 合併後，owner 看圖核准再合併第二批
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:608d53e9333a68beb5d494923aded12550a218e1ad5f231b70ecfc461c145934 -->
### Canonical memory checkpoint — cli-20261223-010544

- Writer: `governance_tools.memory_record`
- Record identity: `608d53e9333a68beb5d494923aded12550a218e1ad5f231b70ecfc461c145934`
- Commit binding: `5fbfa20` (bound)
- Record: READ-ART-08：六張閱讀插畫接入，覆蓋 39/60。分工表與夜市初版人物數與文章不符，重畫後通過。
- Validation boundary: 本機 Chrome：建置、check_site_build、wavec_reading_ui、library_filters、funnel07、waveb_uiux、seo、d3b_site_pwa、perf03 與 Node 測試 exit 0；六張雜湊一致。NOT CLAIMED：owner 美術核准、正式站
- Next action: PR 105、108 合併後，owner 看圖核准再合併
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:eb0ffb7da6bfb8ac27aa7475a3c07b20520785121dd1b3643da17be3b437e183 -->
### Canonical memory checkpoint — cli-20261222-190159

- Writer: `governance_tools.memory_record`
- Record identity: `eb0ffb7da6bfb8ac27aa7475a3c07b20520785121dd1b3643da17be3b437e183`
- Commit binding: `38e09ae` (bound)
- Record: ART-EN-01：My Breakfast 與 My Pet Cat 考卷加入實體插畫。Codex 製圖與實作，Claude 複審並改為圖片已載入時同步列印。
- Validation boundary: 本機 Chrome：建置、check_site_build、en_tw07_story_exam_ui、d3b_site_pwa、perf03、story_packs exit 0；彩色與灰階 A4 人工看圖。NOT CLAIMED：iPhone 真機列印、owner 美術核准、正式站
- Next action: owner 看圖核准後合併
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:e35d206bf6011144470cd6bdfd8ec335827d27cc1cf7ca29802930e9f1f1e825 -->
### Canonical memory checkpoint — cli-20261223-011816

- Writer: `governance_tools.memory_record`
- Record identity: `e35d206bf6011144470cd6bdfd8ec335827d27cc1cf7ca29802930e9f1f1e825`
- Commit binding: `71a29d9` (bound)
- Record: 英文情境短文其餘四張插畫接入，六篇皆有圖。雨天初版照抄早餐圖的麵包與杯子，重畫後通過。
- Validation boundary: 本機 Chrome：建置、check_site_build、en_tw07_story_exam_ui（六篇 A4 頁數）、fix98、d3b_site_pwa、Node exit 0；六張雜湊一致；灰階學生卷人工檢視。NOT CLAIMED：owner 核准、實體印表機、iPhone
- Next action: owner 看圖核准後合併 PR 107
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:5dc3e6556869df6008f34e4af147bf38b8538ada8a72b11ed755be05c02038f9 -->
### Canonical memory checkpoint — cli-20261223-095555

- Writer: `governance_tools.memory_record`
- Record identity: `5dc3e6556869df6008f34e4af147bf38b8538ada8a72b11ed755be05c02038f9`
- Commit binding: `c561eca` (bound)
- Record: PR 107 CI 失敗修正：英文學生卷在較寬字型下變兩頁，收緊列印間距並加入 263mm 高度檢查；併入 main（PR 105、108、109）。Owner 已核准 24 張插畫
- Validation boundary: 本機 Chrome：check_site_build、en_tw07_story_exam_ui、fix98_print_hints、d3b_site_pwa、wavec_reading_ui、wavee_seo_discovery、perf03、Node exit 0；五種字型六篇皆一頁
- Next action: CI 通過後合併 PR 107；部署另需 Owner 核准
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:30f05f3ca389cc8e60d627dac789937b3f395e2640e1b2d2f98299c3728d1b98 -->
### Canonical memory checkpoint — cli-20261223-011612

- Writer: `governance_tools.memory_record`
- Record identity: `30f05f3ca389cc8e60d627dac789937b3f395e2640e1b2d2f98299c3728d1b98`
- Commit binding: `971d4d3` (bound)
- Record: PERF-08：閱讀圖書館控制項先保留版面。複審修正選擇器中文變成問號、id 選擇器蓋過 flex 兩項缺陷。
- Validation boundary: 本機 Chrome 慢速網路：CLS 390px 0.2957 降為 0，1280px 0.0065；建置、check_site_build、filters、reading_ui、uiux、perf03、pwa、Node exit 0
- Next action: CI 通過後由 owner 決定合併；國語考卷位移另案
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:cb44c7dd570f452d8e56486a1c0f688ac11a0c5f7c7c5161f968964034f5f32d -->
### Canonical memory checkpoint — cli-20261223-140032

- Writer: `governance_tools.memory_record`
- Record identity: `cb44c7dd570f452d8e56486a1c0f688ac11a0c5f7c7c5161f968964034f5f32d`
- Commit binding: `1dbf638` (bound)
- Record: READ-Q-V01/V02：文章可設 questionVersion，版本 2 起進度存於 <slug>-q<n>，版本 1 鍵與位元組不變；舊紀錄保留、不轉換；家庭備份還原可保留舊版紀錄；沒有任何文章切到版本 2，也沒有 SQL 變更。Claude 複審 PASS
- Validation boundary: 本機 Chrome：reading_question_versions（Node 50 項中含新測試、換回舊程式時 14 項失敗）、reading_question_versions_ui、wavec_reading_ui、funnel07、sync06、family_production、family_browser、family_legacy、resend、lifecycle、load_timeout、learning、recovery、transfer、d3b_site_pwa、check_site_build exit 0
- Next action: 開 PR 等 CI；採用新版題目另需 Owner 決定
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:9707b1a13706ac02a960eaa60cc4fe269aa85c37ba2af0e385e7010de10f29a6 -->
### Canonical memory checkpoint — cli-20261223-011214

- Writer: `governance_tools.memory_record`
- Record identity: `9707b1a13706ac02a960eaa60cc4fe269aa85c37ba2af0e385e7010de10f29a6`
- Commit binding: `b273abc` (bound)
- Record: READ-Q-02：24 題第二版候選。無文兩輪都答對由 22 降為 12；發現同一 slug 只有一個進度位置，換題會覆寫舊紀錄。
- Validation boundary: gpt-6.1-terra 無文 15/24、16/24，附文 24/24；相容性測試 12 項通過，6 項 todo 仍失敗。NOT CLAIMED：學童難度
- Next action: 採用前先做版本化進度保存
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:0116702cf791d741f7583d537989927e3132787b885a022d6ce1b5161fad8858 -->
### Canonical memory checkpoint — cli-20261223-140314

- Writer: `governance_tools.memory_record`
- Record identity: `0116702cf791d741f7583d537989927e3132787b885a022d6ce1b5161fad8858`
- Commit binding: `56a69f4` (bound)
- Record: ART-W10：七張中文閱讀插畫，46/60。Claude 逐張審查：畫錯的那一面（場景錯成戶外）、月亮日記（光線方向矛盾）退回重畫後通過
- Validation boundary: 本機 Chrome：check_site_build、Node、read_tw07_library_filters、wavec_reading_ui、wavee_seo_discovery、d3b_site_pwa exit 0；七張雜湊與 alt 一致
- Next action: Owner 看圖核准
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:cf6444e09bdf21d18800a041d38c71a79ec37d6026e4db19d2cbb863604bdeb4 -->
### Canonical memory checkpoint — cli-20261223-142240

- Writer: `governance_tools.memory_record`
- Record identity: `cf6444e09bdf21d18800a041d38c71a79ec37d6026e4db19d2cbb863604bdeb4`
- Commit binding: `10ec783` (bound)
- Record: ART-W11/W12：十四張中文閱讀插畫，60/60。Claude 逐張審查：書籤、轉傳、班會三張因寫實畫風與全站不一致退回重畫後通過；城市夜晚與錄音兩張裁去過寬白邊。新增 60 篇皆有專屬插畫的測試
- Validation boundary: 本機 Chrome：check_site_build、Node、read_tw07_library_filters、wavec_reading_ui（60 張縮圖 390/1280px）、wavee_seo_discovery、d3b_site_pwa exit 0；清冊雜湊一致
- Next action: Owner 看圖核准
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:9a8245c30f125058995c0ab6558910e2e0a5f3fb1c97eb34374319c83eb50d02 -->
### Canonical memory checkpoint — cli-20261223-143228

- Writer: `governance_tools.memory_record`
- Record identity: `9a8245c30f125058995c0ab6558910e2e0a5f3fb1c97eb34374319c83eb50d02`
- Commit binding: `5651c98` (bound)
- Record: READ-Q-V03：六篇 24 題以 questionVersion 2 接入；第一版題組存為測試 fixture，舊進度逐位元組保留。Claude 複審換掉一個有爭議的干擾項、統一一題選項用詞，並重跑盲測
- Validation boundary: 有文章盲測 24/24、無歧義；Node 47/47；本機 Chrome：題目版本升級、閱讀、圖書館、funnel07、PWA、SEO、家庭正式版、SYNC-06、lifecycle、recovery、learning exit 0
- Next action: Owner 決定是否採用；先合併 PR 112 與 106
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:a43b14db4441682d6bdd1c1c2a516ee0eb1595481acb3b3debdc52f0e34f982a -->
### Canonical memory checkpoint — cli-20261223-150317

- Writer: `governance_tools.memory_record`
- Record identity: `a43b14db4441682d6bdd1c1c2a516ee0eb1595481acb3b3debdc52f0e34f982a`
- Commit binding: `2bad718cf18d5952004eceb5744d6c9da03eb94e` (bound)
- Record: 英文情境短文考卷納入量測白名單；新增閱讀開始與完成事件（只含年段）；錯題複習卷標示 source=review；新增路由漏列即失敗的檢查；隱私權說明與事件字典同步
- Validation boundary: Claude 重跑 11 項 exit 0：hub/legacy build、check_site_build、grow_e01_measure、launch_l02_ga4、en_tw07_story_exam_ui、wavec_reading_ui、reading_question_versions_ui、retest_exam_e2e、funnel05c_privacy、d3b_site_pwa；正式 GA4 收件未驗證
- Next action: 等擁有者核准合併；上線後確認 GA4 收到新事件
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:d8e936b1de8e74b5ef49c2a6d368eef88b8a3ce95895e36ce04e19f3b520cbb3 -->
### Canonical memory checkpoint — cli-20261223-151924

- Writer: `governance_tools.memory_record`
- Record identity: `d8e936b1de8e74b5ef49c2a6d368eef88b8a3ce95895e36ce04e19f3b520cbb3`
- Commit binding: `526e6a0eab07935a8861ef1ef827b9ae767fdf49` (bound)
- Record: 首頁首屏改為四個直達入口（國語考卷、國字練習紙、英文練習、閱讀故事），手機與電腦皆 2x2；英文卡加入情境短文考卷；手機清單連結高度至少 44px
- Validation boundary: Claude 重跑 exit 0：hub/legacy build、check_site_build、home_mobile_entry（390x664、360x640、1280x720）、ux_cleanup_pr1、waveb_uiux、funnel01、funnel04、mobile_tabbar_first_tap、wavee_seo_discovery、grow_e01_measure、test_english_trial_packaging；真實手機未驗證
- Next action: 等擁有者核准合併；上線後比較手機首次造訪到工具頁的比例（基線 40.9%，目標 50%）
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:6e62909cf73751470b9b062f63e9a220360862d6b51890b1fb1096e111550acd -->
### Canonical memory checkpoint — cli-20261223-152522

- Writer: `governance_tools.memory_record`
- Record identity: `6e62909cf73751470b9b062f63e9a220360862d6b51890b1fb1096e111550acd`
- Commit binding: `f7b4da0523336a15a9f32f6dc881a29f7bb647ab` (bound)
- Record: 手機工具頁：國語考卷帶入課文後移到產生按鈕、產生後移到預覽、注音載入中有提示；國字練習紙帶入後固定操作列保留，空白時提示先選課本或輸入生字；新增手機流程與隔日回訪測試
- Validation boundary: Claude 重跑 exit 0：hub/legacy build、check_site_build、ux_mob01_flows（合成教材）、zh_mobile_p0、zh_print_p0、fix98_print_hints、wave3_ctx_exam_e2e、ctx05_vertical_layout、retest_exam_e2e、retest_identity_gate_e2e、unit、ux300_cur_wave1/2/3、cat_ux09_prod_bring、waveb_uiux；真實課本流程為 Codex 執行、Claude 未重跑；真機未驗證
- Next action: 等擁有者核准合併；上線後比較手機工具頁到產生練習的比例（基線 36.9%，目標 40%）
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:28f7c4f39dea8716c57a843fa941d453d425c647bedfbc0c9474b7bdb270e51e -->
### Canonical memory checkpoint — cli-20261223-154116

- Writer: `governance_tools.memory_record`
- Record identity: `28f7c4f39dea8716c57a843fa941d453d425c647bedfbc0c9474b7bdb270e51e`
- Commit binding: `df43222e670fd8267ab76c384901cbf75c400436` (bound)
- Record: 七個核准 PR（106、110、111、112、113、114、116）合併為 cb9a08e 並部署；PLAN 更新發布狀態與 GA4 基線；READ-Q-03 六篇 24 題候選（四輪修訂）
- Validation boundary: 部署 Run 51274254604 成功；正式站 358/358 檔案一致、60 篇插畫無破圖、第二版 24 題與 main 相同、圖書館 CLS 0；READ-Q-03 附文 24/24 無歧義，無文六輪平均 15.2/24，未達 14 目標；read_tw_quality 11 項通過
- Next action: 等擁有者決定 PR 117、118、119 與 READ-Q-03；2026-12-29 後計算 D7
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:175e7861e8214ea9052c8567435e20aa86b0098c2e4ecc74a007daad25b5eff2 -->
### Canonical memory checkpoint — cli-20261223-165733

- Writer: `governance_tools.memory_record`
- Record identity: `175e7861e8214ea9052c8567435e20aa86b0098c2e4ecc74a007daad25b5eff2`
- Commit binding: `106314e1b3b9df628a6a8080eee9281dc9242a2e` (bound)
- Record: 選課元件預設最新學年度（115），學期隨之帶出；換出版社時保留已選學年；PLAN 記錄 601c446 上線
- Validation boundary: Claude 執行 exit 0：picker_default_year（新）、check_site_build、ux300_cur_wave1/2/3、cat_ux09_prod_bring、r11p_lesson_flow、r11p_curriculum、cat300_synthetic、ux_mob01_flows、cat300_release（真實目錄 194 課、195 組）、ux300_cur01_repro、r11ux_family_production；真機未驗證
- Next action: 等擁有者核准合併與部署
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:2e3c89bfd02d50671728dbac87c5631fcc23b97a414b21e811ab08a52bf0aa76 -->
### Canonical memory checkpoint — cli-20261223-183513

- Writer: `governance_tools.memory_record`
- Record identity: `2e3c89bfd02d50671728dbac87c5631fcc23b97a414b21e811ab08a52bf0aa76`
- Commit binding: `38ea2adb9af41aa93575327bc13660e4875ecbbe` (bound)
- Record: 最早的閱讀文章在 reading_start／reading_complete 補上低年級 band；根因是 reading.js 直接讀 gradeBand，沒有沿用全站的低年級預設
- Validation boundary: grow_e01_measure.py 5 項全過；正式站 GA4 即時報表已收到 reading_start
- Next action: GA4 需由 owner 登記 band 自訂維度
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:883415dae98a0dd0a0102b3c6935e0da03324db6069ed10584fe2417bbbd1c41 -->
### Canonical memory checkpoint — cli-20261223-184349

- Writer: `governance_tools.memory_record`
- Record identity: `883415dae98a0dd0a0102b3c6935e0da03324db6069ed10584fe2417bbbd1c41`
- Commit binding: `abfd506a3008a3bded901ea0a514dff078491ac4` (bound)
- Record: 12 張原創英文名詞圖示接入單字卡，並新增看圖拼字學生卷與家長解答
- Validation boundary: english_word_art.py 通過；A4 PDF 與灰階由 Claude 目視複審
- Next action: 等 owner 核准圖片上線
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:aa99cf6347508e7f73ebca5d2d4bce2d7b216a6d92cdf71333e9183f3ae9781e -->
### Canonical memory checkpoint — cli-20261223-185845

- Writer: `governance_tools.memory_record`
- Record identity: `aa99cf6347508e7f73ebca5d2d4bce2d7b216a6d92cdf71333e9183f3ae9781e`
- Commit binding: `423a38999b757f7e1483af14e38d02bbf5a2e3fd` (bound)
- Record: 國語考卷與國字練習紙可跨日接續上次的內建教材課次，並提供下一課；只存教材識別，依身分隔離
- Validation boundary: lesson_last_choice.py 通過；正式教材清單 390px 實走兩個工具
- Next action: 等 owner 核准合併；RET-03 手機傳到電腦接續
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:e0aa69d3e74e0456ec61217c90f80cc40fc5323d803047e46d01692cce0a539c -->
### Canonical memory checkpoint — cli-20261223-191259

- Writer: `governance_tools.memory_record`
- Record identity: `e0aa69d3e74e0456ec61217c90f80cc40fc5323d803047e46d01692cce0a539c`
- Commit binding: `398671dac133e71734a7b4e593b23d8521e20742` (bound)
- Record: 六篇閱讀題改用第三批修訂題並分開保存版本；無文平均 14.7/24 未達 14 題目標
- Validation boundary: 閱讀 Node 74 項與 Chrome 版本隔離測試通過
- Next action: 等 owner 決定是否採用
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:373671a4f395688bf406e2ad455b7704702b2a0f287cdc3b500c7438e66a6881 -->
### Canonical memory checkpoint — cli-20261223-191811

- Writer: `governance_tools.memory_record`
- Record identity: `373671a4f395688bf406e2ad455b7704702b2a0f287cdc3b500c7438e66a6881`
- Commit binding: `38234ca9e9e2dcca01b13d21eef7d70eaa61b9f5` (bound)
- Record: 國語考卷手機載入預留選課區高度，CLS 0.109 降為 0；載入中切換來源不會留下佔位區
- Validation boundary: perf_exam_cls.py 通過；回訪家長情境 0.01
- Next action: 等 owner 核准合併
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:18d351e5dd6fd6c07b57a0cc8907f7a0e2a77bc2871ceed70c2030cd02e0fb32 -->
### Canonical memory checkpoint — cli-20261223-193032

- Writer: `governance_tools.memory_record`
- Record identity: `18d351e5dd6fd6c07b57a0cc8907f7a0e2a77bc2871ceed70c2030cd02e0fb32`
- Commit binding: `dce86970161cbecf31211f3aabc08a31484f9369` (bound)
- Record: 國語考卷與國字練習紙可用連結傳到電腦接續，連結只含教材識別與設定；更新 PLAN 對帳
- Validation boundary: 合併 #122-#126 後 20 項瀏覽器檢查通過；正式教材清單手機到電腦內容一致
- Next action: 等 owner 核准整批合併與部署
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:634c89469dc392586ad5e6e501899d43036207659bf7a0b6f912a34650b3c3fd -->
### Canonical memory checkpoint — cli-20261223-213544

- Writer: `governance_tools.memory_record`
- Record identity: `634c89469dc392586ad5e6e501899d43036207659bf7a0b6f912a34650b3c3fd`
- Commit binding: `77262a915a620fba8490b3b8b33a2df60985e84f` (bound)
- Record: 國字練習紙有上次紀錄時預留選課區，CLS 0.139 降為 0.012；PLAN 對帳 #122-#127 已上線
- Validation boundary: perf_exam_cls.py 新增回訪情境通過；6 項相關瀏覽器檢查通過
- Next action: 等 owner 核准合併並部署
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:fb88cf79215760b809743f13a06b5466f4f11b4db4a628d1fbf3a8f0a28bd4be -->
### Canonical memory checkpoint — cli-20261224-001247

- Writer: `governance_tools.memory_record`
- Record identity: `fb88cf79215760b809743f13a06b5466f4f11b4db4a628d1fbf3a8f0a28bd4be`
- Commit binding: `085bba396d6cd638903daabcb20b6ff2e9251d81` (bound)
- Record: READ-Q-03 線上第二版重測 14.3/24；第六輪候選 13.2/24、附文 24/24，只出候選
- Validation boundary: read_q_r6_candidates 與 read_q_version_compat 通過；六輪無文加一輪附文盲測
- Next action: 等 owner 決定是否採用為 questionVersion 3
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:7cde30555ae3deca9e6e966a5380e3faf9725b974f181355bf1bb94b1e2174ec -->
### Canonical memory checkpoint — cli-20261224-001740

- Writer: `governance_tools.memory_record`
- Record identity: `7cde30555ae3deca9e6e966a5380e3faf9725b974f181355bf1bb94b1e2174ec`
- Commit binding: `a5b220e244e50bfa3262842ee3c1f6170df0130d` (bound)
- Record: 新增量測與 sitemap 報表、12/29 與 12/31 比較模板；三個教師頁補 noindex
- Validation boundary: measure_release_report.py 通過；四項突變皆失敗
- Next action: 等 owner 核准合併；12/31 後填表
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:f767cc11ce4fe744b3e4a24408a37a6099f3e21cafa470897898834bf0ad0e7a -->
### Canonical memory checkpoint — cli-20261224-002002

- Writer: `governance_tools.memory_record`
- Record identity: `f767cc11ce4fe744b3e4a24408a37a6099f3e21cafa470897898834bf0ad0e7a`
- Commit binding: `03de53d72127155a6fc12682798e51960ac8afc8` (bound)
- Record: 傳到電腦確認卡綁定當時身分；接受後記為上次；忽略未來日期紀錄；新增 13 個邊界情境
- Validation boundary: lesson_cross_device_boundaries 13/13；修正前 10/13；lesson_last_choice、lesson_handoff_link 通過
- Next action: 等 owner 核准合併
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:4e1230e19394aedd684b848f159c395ef113a127391716ac1fcbea4b6e831121 -->
### Canonical memory checkpoint — cli-20261224-002843

- Writer: `governance_tools.memory_record`
- Record identity: `4e1230e19394aedd684b848f159c395ef113a127391716ac1fcbea4b6e831121`
- Commit binding: `802bf0e73e8675d7f96a88cea7031c3cbfc69d2b` (bound)
- Record: 加寬注音欄修正聲調碰格線；新增 PDF 驗收包；更新真機清單
- Validation boundary: pdf_acceptance_pack 10 份 PDF 通過，修正前失敗；zh_mobile_p0、zh_print_p0、zh_pdf_glyph_ink、ux300_pdf 通過
- Next action: 等 owner 核准合併與真機、紙本驗收
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:5ad23a5fd82e71b5eddac9a695c64178e3db168f32006781be9856904c2dab15 -->
### Canonical memory checkpoint — cli-20261224-003630

- Writer: `governance_tools.memory_record`
- Record identity: `5ad23a5fd82e71b5eddac9a695c64178e3db168f32006781be9856904c2dab15`
- Commit binding: `e3af49d092a096965ef0fc440f5fbe7e12fdf710` (bound)
- Record: 情境短文改按需載入；工具頁不載閱讀資料；離線閱讀保留
- Validation boundary: perf09、ctx07、d3b_site_pwa、sync06、perf03 通過
- Next action: 等 owner 核准合併
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:20e86bc7ef2c2b1e5183320732e91cb752e907575fe5582c860665e07bd5d51f -->
### Canonical memory checkpoint — cli-20261224-003700

- Writer: `governance_tools.memory_record`
- Record identity: `20e86bc7ef2c2b1e5183320732e91cb752e907575fe5582c860665e07bd5d51f`
- Commit binding: `a9cb8c99f59feb7b062a5873ffd03309e0a6b2e6` (bound)
- Record: 國字練習紙、國語考卷、學習資源的標題說明與常見問題補上通用搜尋字
- Validation boundary: wavee_seo_discovery、funnel01_discovery_audit、waveb_uiux 通過
- Next action: 等 owner 核准合併；部署後看非品牌字曝光
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:c282c5395ebc7b0a94a15f1f280d8da6db418a60da2a9d12f217c28602eb6c66 -->
### Canonical memory checkpoint — cli-20261224-004021

- Writer: `governance_tools.memory_record`
- Record identity: `c282c5395ebc7b0a94a15f1f280d8da6db418a60da2a9d12f217c28602eb6c66`
- Commit binding: `47ad4f260e53c13eaf88a18df8dcb2d2804cf89e` (bound)
- Record: 交接資料改為套用後才清除；重繪不取消送出；載入失敗顯示提示
- Validation boundary: lesson_transfer_race 矩陣 48/48、定向 17/17，修正前定向 2/17
- Next action: 等 owner 核准合併
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:4898f3b4f71cd12234865b94ecd3a4abda83ee72898d467a1e410862f2275abf -->
### Canonical memory checkpoint — cli-20261224-005916

- Writer: `governance_tools.memory_record`
- Record identity: `4898f3b4f71cd12234865b94ecd3a4abda83ee72898d467a1e410862f2275abf`
- Commit binding: `ea366347e70b0ecd9e8a9c734d1bbf725543a18a` (bound)
- Record: 新增 tool_start、lesson_apply、generate_blocked 三個固定類別事件
- Validation boundary: funnel_steps 12/12；四項突變失敗；grow_e01、launch_l02、measure_release_report 通過
- Next action: 等 owner 核准合併；部署後登記 GA4 自訂維度
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:765f9d6cfd4fc7f23de566a9a3bf9abf1b62ed7d1eb7e90c6706c6b1122b8f94 -->
### Canonical memory checkpoint — cli-20261224-102813

- Writer: `governance_tools.memory_record`
- Record identity: `765f9d6cfd4fc7f23de566a9a3bf9abf1b62ed7d1eb7e90c6706c6b1122b8f94`
- Commit binding: `b3e39a9b931c99668ff8930ce320393b0fec556f` (bound)
- Record: 國語考卷初始化期間選擇出題方式時，仍建立草稿、課次摘要與傳到電腦。
- Validation boundary: lesson_transfer_race 新增 early_source 修正前 0/4、修正後 4/4；完整矩陣 48/48；相關九項測試通過
- Next action: 等 CI 與 owner 核准合併及部署；真機驗收
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:39ab64c2296be14491df8dc1855273eb7415f94d4024ba82200b52a6bc9a7a7b -->
### Canonical memory checkpoint — cli-20261224-131949

- Writer: `governance_tools.memory_record`
- Record identity: `39ab64c2296be14491df8dc1855273eb7415f94d4024ba82200b52a6bc9a7a7b`
- Commit binding: `569d479bc9f7491da549edf474f0c68512c6d2a7` (bound)
- Record: PR 139 對齊 main d5e1f32c：解決 PLAN 衝突，更新 GA4 已查證事實與基線限制，真機清單對齊並補 B5、主畫面、離線、冷啟動，CI 的 PR 檢查改跑全部單元測試
- Validation boundary: 105 項單元測試通過；UTM registry 檢查通過；hub 建置成功
- Next action: CI 與獨立複審通過後由 owner 決定合併
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:68b979802a3645bf9dc310140f1f5f0fe1e2c537b7e18a0c3970d0bfeafc20fd -->
### Canonical memory checkpoint — cli-20261224-132545

- Writer: `governance_tools.memory_record`
- Record identity: `68b979802a3645bf9dc310140f1f5f0fe1e2c537b7e18a0c3970d0bfeafc20fd`
- Commit binding: `c514ac7b920cb00cea0386e074e82cb899e1cad6` (bound)
- Record: PR 139 獨立複審 N9：1 項必修、4 項建議全部修正，並補 Search Console 查驗結果
- Validation boundary: 105 項單元測試通過；公開差量掃描未見個資、金鑰、私人路徑或實際人數
- Next action: CI 與差量複審通過後由 owner 決定合併
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:dc70535607524dbccc3bd43ed9607cd69b1836ab39b789087f971855ddc9a6c9 -->
### Canonical memory checkpoint — cli-20261224-132914

- Writer: `governance_tools.memory_record`
- Record identity: `dc70535607524dbccc3bd43ed9607cd69b1836ab39b789087f971855ddc9a6c9`
- Commit binding: `cbe0390dcfd142ec0c04ee6236980b152b2ea024` (bound)
- Record: PR 139 差量複審 N10：補 GA4 分臂取數步驟、Search Console 舊段落標為歷史、D7 可讀日與 Firebase 缺口更正
- Validation boundary: 105 項單元測試通過；公開差量數字掃描只見門檻與合成值
- Next action: CI 與最後一次差量確認
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:61d29a179944ea76d9214cb1df0f59859df2000c88411300e280010817cad64a -->
### Canonical memory checkpoint — cli-20261224-133507

- Writer: `governance_tools.memory_record`
- Record identity: `61d29a179944ea76d9214cb1df0f59859df2000c88411300e280010817cad64a`
- Commit binding: `c78fdfea8aceca7b65ee52c7bc2dfbd69b1d9020` (bound)
- Record: PR 139 新增檔案逐份稽核（28 檔分 22 份）：匿名化社團名稱、移除兩處未證實的成效用語、實驗連結檢查改用已排除活動
- Validation boundary: 105 項單元測試通過；逐份稽核其餘無發現；測試只依賴標準函式庫
- Next action: CI 通過後由 owner 決定合併
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:ad98ed0019e192a56c7c5d0adf2aa1194dd26ae7efe55a55226128b5d5048022 -->
### Canonical memory checkpoint — cli-20261224-133841

- Writer: `governance_tools.memory_record`
- Record identity: `ad98ed0019e192a56c7c5d0adf2aa1194dd26ae7efe55a55226128b5d5048022`
- Commit binding: `de965cebdb03300f7282aa6b606a8822fb402c08` (bound)
- Record: 查證已發布 Reel 與英文貼文的實際連結：Reel 的活動與媒介代碼不符網站規則而被移除，英文貼文沒有代碼；內容包說明改為一律用 registry 產生連結
- Validation boundary: 以正式站頁面實跑並攔截 Google 請求，舊連結只剩 source 與 content，registry 連結四項齊全；105 項單元測試通過
- Next action: owner 決定是否修改貼文連結
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:d15239e52cf3481ff86a424cb7641d8c460a221f92d64d806d40d5ce2bd123a3 -->
### Canonical memory checkpoint — cli-20261225-152735

- Writer: `governance_tools.memory_record`
- Record identity: `d15239e52cf3481ff86a424cb7641d8c460a221f92d64d806d40d5ce2bd123a3`
- Commit binding: `a6cf6e2102dd84fac34f7dd5853ffe6728a1e960` (bound)
- Record: MATH-300 第一輪：一、二年級數學考卷產生器（不公開頁面）、131 課綱碼目錄、獨立求解器與 QA 報告
- Validation boundary: 求解器 57 題型各 3000 種子與 4000 份整卷 0 失敗；盲解 285 小題一致；Chrome、Edge 紙本測試通過；L01–L12 57 種中 56 種通過，T05-a1 因原創性未比對未通過
- Next action: 草稿 PR 供人工驗收；教師審題、原創性比對、真機列印
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:c469db6d361b030ce882bce9e91250cb23971348259cf5199fe1a7fcbaf110fd -->
### Canonical memory checkpoint — cli-20261225-192943

- Writer: `governance_tools.memory_record`
- Record identity: `c469db6d361b030ce882bce9e91250cb23971348259cf5199fe1a7fcbaf110fd`
- Commit binding: `12317329e63a8fb64060e16f57148dcc5cde3369` (bound)
- Record: MATH-300 第二輪：數學考卷可選康軒／南一／翰林、年級、學期、單元；415 種題型取代第一輪 57 種
- Validation boundary: 166000 題與 13320 份整卷 0 失敗；獨立求解一致；Chrome、Edge 四組瀏覽器測試通過；非作者 AI 審題兩輪，未改意見列在 docs/math-300/QA-SCORES.csv
- Next action: PR 供 owner 決定合併；教師審題、原創性比對、真機列印；N-2-4 估算未做
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:d99851081e5bd413041fcf35217583f00df1360826cb6dd063d5284325a13cc9 -->
### Canonical memory checkpoint — cli-20261225-210240

- Writer: `governance_tools.memory_record`
- Record identity: `d99851081e5bd413041fcf35217583f00df1360826cb6dd063d5284325a13cc9`
- Commit binding: `e2355b0f8c4a95b35e610c55efc69a082bcebd6b` (bound)
- Record: Math exam: added estimation (N-2-4, 10 question types) to the three-digit unit of all three publisher orders, reworked the 25 question types with open review notes, and added a WebKit workflow. The independent solver found a-money-b3 could draw two equal piles; fixed.
- Validation boundary: 170000 cases and 13320 papers with independent solving, 11 unit tests, exam e2e in Chrome and Edge (Edge before the last a-money-b3 fix), build check.
- Next action: Merge after CI and WebKit pass, deploy family-beta, check the live page. Teacher review, child trial, real phones and printer remain.
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:3a916c61a7f0db0baefc77f7cb9ce5e97cd78370f7a3866d7d995c203d499279 -->
### Canonical memory checkpoint — cli-20261226-005740

- Writer: `governance_tools.memory_record`
- Record identity: `3a916c61a7f0db0baefc77f7cb9ce5e97cd78370f7a3866d7d995c203d499279`
- Commit binding: `272044ab0186f60ca705340241246de707e0077b` (bound)
- Record: Math papers cover grades 3-4: 502 question types, 41 topics, 12 more textbooks; second reviews of grades 1-2 and 3-4; math page indexable, usage events, weekly plan.
- Validation boundary: math_property 370800 cases and 26740 papers PASS; math_exam_e2e Chrome all groups, Edge controls and grade 3-4 papers PASS; affected site tests PASS.
- Next action: Owner decides merge and deploy; teacher review of the questions; grades 5-6 later.
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:12cc3c332bb2d59432dc88f555af6ede5ab4e41b2c8877d9994ceff490db77e9 -->
### Canonical memory checkpoint — cli-20261226-103005

- Writer: `governance_tools.memory_record`
- Record identity: `12cc3c332bb2d59432dc88f555af6ede5ab4e41b2c8877d9994ceff490db77e9`
- Commit binding: `c95e6232cf80e3396e8043a483bf2f8d31929f4f` (bound)
- Record: Math release gate for grades 1-4: teaching order and answer pattern checks, 41 question types fixed, blind AI review of literacy questions, teacher review form, phone print fix, release check.
- Validation boundary: math_property 370800 cases, math_content, math_exam_e2e Chrome all groups and Edge controls and phones, math_live_check --local PASS.
- Next action: Teacher review, real phones and printer; owner decides merge and deploy.
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:c28526d8fc951d47e5dc67192d6f90fc798e0291bf6295bc572e89b26cdb2454 -->
### Canonical memory checkpoint — cli-20261226-115303

- Writer: `governance_tools.memory_record`
- Record identity: `c28526d8fc951d47e5dc67192d6f90fc798e0291bf6295bc572e89b26cdb2454`
- Commit binding: `1dd9a33` (bound)
- Record: 國語原創短文 194 篇盲審，179 篇修訂，全部多音字重標；新增審查紀錄與 CI 檢查（Issue 15）
- Validation boundary: story_quality、ctx01_05、涵蓋率 194/3276、wave3、wave4、zh_story_multi_lesson、ctx05_vertical_layout、r11p、cat300_synthetic、retest_exam、zh_pdf_glyph_ink 皆 exit 0；抽看 18 課 36 份 PDF
- Next action: 等 owner 決定合併；教師與孩子試讀尚未進行
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:0f7fa6b3fcd61bdf35b94f4c5396e7f3821ebebcf44f61523ba25a4eb368e473 -->
### Canonical memory checkpoint — cli-20261226-132046

- Writer: `governance_tools.memory_record`
- Record identity: `0f7fa6b3fcd61bdf35b94f4c5396e7f3821ebebcf44f61523ba25a4eb368e473`
- Commit binding: `57e4202` (bound)
- Record: 試讀後修兩篇短文的代名詞指涉（搖搖蝸牛、看大象），Skill 補代名詞規則（Issue 15）
- Validation boundary: 兩篇重新盲審通過並重新校音；story_quality、ctx01_05、涵蓋率 194/3276、出卷列印與課次流程測試皆 exit 0
- Next action: CI 通過後合併 PR 160，不部署；教師與孩子試讀尚未進行
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:6706ef741dd9298bc2f0a496f271d70451cb7256bf3b93184fcaebc1ba486ce2 -->
### Canonical memory checkpoint — cli-20261226-141853

- Writer: `governance_tools.memory_record`
- Record identity: `6706ef741dd9298bc2f0a496f271d70451cb7256bf3b93184fcaebc1ba486ce2`
- Commit binding: `274b7c8` (bound)
- Record: Issue 161 首輪：課綱 212 碼對照、60 則成語題庫（低中高各 20）、未公開的 A4 成語練習單候選、五類國語規格；PR 160 已合併到 main（e3d782b8），未部署
- Validation boundary: idiom_engine 與 idiom_content 9/9；idiom_e2e Chrome 連續 12 次通過（12 份 PDF）；六輪獨立盲審，最後 P0/P1 為 0，另有 1 件讀音與辭典不同已註明；短文、數學、閱讀、英文、列印回歸通過
- Next action: 等老師與孩子試用；WebKit 由 CI 檢查；owner 決定是否合併
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:22e7c2490a68499fbf0ea292a5b98eb51fc652ae25c4ccb33b4e24028e92b690 -->
### Canonical memory checkpoint — cli-20261226-172922

- Writer: `governance_tools.memory_record`
- Record identity: `22e7c2490a68499fbf0ea292a5b98eb51fc652ae25c4ccb33b4e24028e92b690`
- Commit binding: `3ffe689faccc2bcd2eb0f16c33ed416d359ec1fa` (bound)
- Record: EDU-NEXT-10H-R3 S01-S07: picker explains missing lessons; full zhuyin for 20 low-grade idioms (bank v2); offline grade 5-6 maths candidates (18) with 46-code mapping; 9 character questions candidate; human review pack tool; read-only GA4/GSC check. Nothing published.
- Validation boundary: node tests/*.mjs 206/206 (ux300_cur_wave1 needs CUR_BUILD_DIR), idiom_e2e and character_e2e chrome PASS, picker/lesson regressions PASS, check_site_build PASS, review pack 14 forms PASS; WebKit in CI; teacher, device and printer checks NOT done
- Next action: Teacher and parent review with the pack; owner decides on merge and sitemap resubmission
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:f946059dba7ac692ec64d8520542099ccf46dc52cf3e0f8b598ad0282c5ed286 -->
### Canonical memory checkpoint — cli-20261226-201805

- Writer: `governance_tools.memory_record`
- Record identity: `f946059dba7ac692ec64d8520542099ccf46dc52cf3e0f8b598ad0282c5ed286`
- Commit binding: `194827a4861430e8f4b2cd8efc8b01b7a7fd930e` (bound)
- Record: R4：五、六年級數學 121 種、認字 30 題、成語 60 則通過品質關卡 v2 的 AI 審查；修正數學答案卷標籤與成語稱謂輕聲；五、六年級 12 冊單元都有寫明版本的公開計畫佐證
- Validation boundary: math_g56_candidates 5 項、每種 1000 組獨立求解一致；math_g56_paper、idiom_e2e、character_e2e、math_exam_e2e 在 Chrome 通過；26 組回歸通過；成長測試 123 項通過。未驗證：WebKit 等 PR CI、教師、孩子、真機、印表機
- Next action: 擁有者決定合併與部署；老師用審閱包審題
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:06a1d9dd7b244526421c999f2275493a0964f4d5a4d05e6c54cddc5923693f91 -->
### Canonical memory checkpoint — cli-20261227-140515

- Writer: `governance_tools.memory_record`
- Record identity: `06a1d9dd7b244526421c999f2275493a0964f4d5a4d05e6c54cddc5923693f91`
- Commit binding: `35c1c2b85782358de4a66af893b19b2634534812` (bound)
- Record: R7：927 種一到四年級題型各抽 2 例對照課綱備註，確認 18 種違反並改寫成第 2 版；限制寫成掃描全題庫的規則。
- Validation boundary: math_property 四段 PASS；curriculum/engine unit 12 項以上通過；math_content 無問題；Chrome、WebKit 一到四年級 A4 考卷 PASS；hub/legacy build 檢查通過；盲解 54 題，53 題一致，另一題重算後答案鍵正確。
- Next action: Draft PR 等 owner 決定；規律、估算等存疑題型待教師確認。
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:960e16fd57761b1642a7c98bec4fb5995aea6f8a01d06a369cf95b66feec8fab -->
### Canonical memory checkpoint — cli-20261227-140923

- Writer: `governance_tools.memory_record`
- Record identity: `960e16fd57761b1642a7c98bec4fb5995aea6f8a01d06a369cf95b66feec8fab`
- Commit binding: `4216af7c67f51bd1880ed58319e0ec7333d55cee` (bound)
- Record: 一到四年級 927 種數學題對照課綱條文：17 種超限題改寫、2 種低機率錯誤修正、代碼改標（S-3-4、N-4-3 改為未涵蓋），新增條文限制測試；16 種待老師判斷的題沒改
- Validation boundary: math_property 370,800 題、math_content、math_limits_unit、math_g56_candidates 通過；19 種各 1,000 組獨立求解一致；盲解 95 題一致；對照條文審查後複審通過；math_exam_e2e 全部群組與 math_live_check --local 在 Chrome 通過。未驗證：WebKit（PR CI）、教師、真機；未部署
- Next action: PR CI 通過後由擁有者決定合併；老師判斷 16 種待判題
- PLAN reconciliation: `updated`

<!-- memory_record_projection:review-log:30687ce2883e34fffdc4c18949d4d77e83ae4ac874e640e894e416e07a3c428c -->
### Canonical memory checkpoint — cli-20261227-141636

- Writer: `governance_tools.memory_record`
- Record identity: `30687ce2883e34fffdc4c18949d4d77e83ae4ac874e640e894e416e07a3c428c`
- Commit binding: `e4e35ab4fc5deb24319c13d41d022e4b077dd554` (bound)
- Record: 擁有者決定把 PR 176 獨有的修正併進 PR 178：c-line 6 種、b-date-a1、c-frac-r1 與 b-date-a2 的新題意，加 N-3-9、N-3-11 測試規則與版本標記；審查另修 c-line-d2 無作用的條件。176 沒有改動
- Validation boundary: math_property、math_content、math_limits_unit（10 條規則）、math_g56_candidates 通過；27 種各 1,000 組獨立求解一致；9 種審查，要改的 4 種改完複審通過；math_exam_e2e 在 Chrome 對移入後的版本通過，最終版本的重跑結果見 PR 178。未驗證：WebKit（PR CI）、教師、真機；未部署
- Next action: 擁有者決定合併 178 並關閉 176；老師判斷 10 種待判題
- PLAN reconciliation: `updated`

<!-- memory_record_projection:review-log:f6c7873576438b7d472e850f1f2209c23d8166b99b4e5302b38d54885b7fa3ac -->
### Canonical memory checkpoint — cli-20261227-155113

- Writer: `governance_tools.memory_record`
- Record identity: `f6c7873576438b7d472e850f1f2209c23d8166b99b4e5302b38d54885b7fa3ac`
- Commit binding: `16659eab77374e0ba488c9ac9d60571261f6a75a` (bound)
- Record: 查公開課程計畫：翰林、南一二年級下學期有教十幾的乘法，康軒沒有列出；先前判為超綱過重。新增 b-teen 9 種，只給翰林、南一的下學期第 5 單元，並加規則與測試
- Validation boundary: math_property 936 種、math_content、math_limits_unit（11 條規則）、math_g56_candidates 通過；9 種各 1,000 組獨立求解一致；盲解 45 題一致；全文審查要改的 3 種改完複審通過；math_exam_e2e 與 math_live_check --local 在 Chrome 通過。未驗證：WebKit（PR CI）、課本、教師、真機；未部署
- Next action: 擁有者決定合併；老師確認 N-2-6 的解讀
- PLAN reconciliation: `updated`

<!-- memory_record_projection:review-log:3db99a9bee04cc1ec694c1d47d497133008719a5b1671db3f3cc5b62d1067f88 -->
### Canonical memory checkpoint — cli-20261227-201102

- Writer: `governance_tools.memory_record`
- Record identity: `3db99a9bee04cc1ec694c1d47d497133008719a5b1671db3f3cc5b62d1067f88`
- Commit binding: `14b13dfb8bc9876c1dd7f8e9317c5abb6bcdb3b7` (bound)
- Record: 拍照確認的詞語可存到指定課次詞庫並帶回國語考卷與練習紙（訪客與各孩子分開，只存在這個瀏覽器）；國語詞語測驗改成直式考卷；PLAN 補上 PR #181 部署 Run 52093288126 成功
- Validation boundary: lesson_words_unit 15/15；lesson_words_e2e 16 項 Chrome 360、WebKit 390 與 1280 通過；identity e2e 8 項 Chrome、WebKit 通過；exam_vertical_paper 5 組 Chrome、WebKit 通過；r12b lifecycle 12/12；unittest 298；PDF 驗收包考卷 3 種通過。Codex 獨立審查 4 項（P1 三項、P2 一項）已修。第一輪 wave3、wave4 各失敗一次，重跑通過，判斷為測試伺服器連線佇列，未證實。真實 OCR 模型只在 CI 跑；真機與印表機未驗證
- Next action: PR CI 通過後由 owner 決定合併與部署；真機照 docs/acceptance/iphone-line-checklist.md 第 24 至 28 項
- PLAN reconciliation: `updated`

<!-- memory_record_projection:review-log:e8f384c97251fe166b996d5914e5086d1e55f887ca75919593520cad619bdba0 -->
### Canonical memory checkpoint — cli-20261227-201409

- Writer: `governance_tools.memory_record`
- Record identity: `e8f384c97251fe166b996d5914e5086d1e55f887ca75919593520cad619bdba0`
- Commit binding: `c2b9bbff1a70496717d3970cfa52a560eb0ae4cc` (bound)
- Record: PR #183 複審修正：移動詞語的行後挖空仍跟著原本的注音；同一個取代同意勾兩次不再擋下儲存
- Validation boundary: lesson_words_unit 15/15；lesson_words_e2e 17 項 Chrome 360、WebKit 390 通過；identity、word_to_phrase、wave3、early_draft、transfer、retest 通過
- Next action: PR #183 CI 通過後由 owner 決定合併與部署
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:b97bf8ee89bb5953831a289fe0d8d745707528faf94beddf847f167210a6c98f -->
### Canonical memory checkpoint — cli-20261227-234312

- Writer: `governance_tools.memory_record`
- Record identity: `b97bf8ee89bb5953831a289fe0d8d745707528faf94beddf847f167210a6c98f`
- Commit binding: `8a553080daa95a5606bc2b9125430f0a969abfc0` (bound)
- Record: EDU-NEXT-12H-R9：改寫照片找字的版面判斷（模型與圈選模式不變）；新增 14 張合成照片、版面單元測試、拍照到出卷全流程測試、詞庫雙分頁與空間不足測試；直式考卷加驗答案、注音不碰線、重印一致。PR 174、177 併入 main 後仍是草稿。真機清單第 24 項改成拍自己寫的字
- Validation boundary: 全新合成照片（最後版本）：Chrome 清楚字 150/150、條件較差 129/131、注音 38/38；WebKit 150/152、127/128、38/38。舊程式清楚字約 4%。photo_practice_words、lesson_words_gaps_e2e、exam_vertical_paper 在 Chrome 與 WebKit 通過；三家出版社一、四、六年級真實課次 92 份考卷兩種引擎通過（翰林六年級 1 組因題目重複被網站正確拒絕）。Python 298、Node 126 通過；瀏覽器回歸 34 項，retest_identity_gate_e2e 在滿載時失敗 1 次，之後 5 次通過，原因未確定。Codex 三輪審查，最後一輪無 P0/P1。Actions：2026-12-27 至 23:35 建站流程 26 次完成或中止、牆鐘合計約 855 分；儲存庫是公開的。本輪牆鐘不到 2 小時
- Next action: 等 CI 與 owner 核准合併；真機清單第 24 至 28 項、A4 紙本與真實手寫仍是 WAIT_OWNER
- PLAN reconciliation: `updated`

<!-- memory_record_projection:review-log:c76d0a38146b913da90d3a71de2a7d303df26883dd11e104b2ca74a8adff6493 -->
### Canonical memory checkpoint — cli-20261228-102651

- Writer: `governance_tools.memory_record`
- Record identity: `c76d0a38146b913da90d3a71de2a7d303df26883dd11e104b2ca74a8adff6493`
- Commit binding: `7bd7e0d7f25397eafebe51bff526f290a580d6df` (bound)
- Record: PR 184 合併並部署到正式站（family-beta，Run 52205434010），owner 核准
- Validation boundary: 正式站拍照相關 13 個檔案與建置相同（忽略換行差異）。合成照片：Chrome 與 WebKit 清楚字 78/78、下載失敗可重試、拍照到出卷流程 47 秒與 51 秒（含下載模型）、照片沒有保留也沒有外傳；GA 請求由測試擋下。WebKit 四項檢查通過後，關閉瀏覽器時逾時。主要頁面回應 200
- Next action: 真機清單第 24 至 28 項、A4 紙本與真實手寫仍是 WAIT_OWNER
- PLAN reconciliation: `updated`

<!-- memory_record_projection:review-log:0cc085c601ba08830b0efe3e6e61072f13acca9dc427c4533939553a1b390359 -->
### Canonical memory checkpoint — cli-20261228-133257

- Writer: `governance_tools.memory_record`
- Record identity: `0cc085c601ba08830b0efe3e6e61072f13acca9dc427c4533939553a1b390359`
- Commit binding: `a1d35822e35176e85eb506492bbf54a105cc5770` (bound)
- Record: EDU-NEXT-24H-R10：四年級乘除兩步驟 12 種（N-4-3）；拍照模型依內容留在快取；修正身分測試掉檔（0ecb59b91e70acc6b12c8fbf0aae77fa71523d5a）與快取（9b81b7acf6b366ba0ffa3d8e292a31db100fae57）；家長五情境比較、流量唯讀分析、國語差額驗收。#174 併入 main 並複查單元對照；#177 加四年級、今日計畫與週報
- Validation boundary: 948 種 379,200 題無不一致；本機 49 項回歸 46 項一次通過，其餘 3 項（flow_fam、lifecycle、math WebKit）單獨重跑通過；拍照測試與數學考卷在 Chrome、WebKit 通過；Codex 兩輪獨立審查，P1 已修。NOT CLAIMED：真機、紙本、老師審閱；WebKit 測試版在同一分頁重複啟動辨識引擎會當機，最小頁面也會，iPhone 是否發生未知
- Next action: owner 決定是否合併 R10；建議修正『選好課次直接按產生會被擋下』
- PLAN reconciliation: `updated`

<!-- memory_record_projection:review-log:4877e200099784e1d34b269d9d3f37301addebee083abb3325f7e3c974502e94 -->
### Canonical memory checkpoint — cli-20261228-140602

- Writer: `governance_tools.memory_record`
- Record identity: `4877e200099784e1d34b269d9d3f37301addebee083abb3325f7e3c974502e94`
- Commit binding: `70bbd3a3928f0350389a1c1616517096e351e496` (bound)
- Record: 國字練習紙：選課程式沒載到時可重新整理，輸入的字保留；測試伺服器重複使用連線
- Validation boundary: 新測試 Chrome、WebKit 通過，舊版會失敗；相關 21 項回歸通過；Codex 複審無意見。NOT CLAIMED：iPhone 實機
- Next action: PR 185 合併後開 PR；國語考卷同一問題交給修改 exam.js 的工作階段
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:c64fcee4a5e87ee230c8866ed306acffe69f619ae57377780e8432cb7780315a -->
### Canonical memory checkpoint — cli-20261228-185811

- Writer: `governance_tools.memory_record`
- Record identity: `c64fcee4a5e87ee230c8866ed306acffe69f619ae57377780e8432cb7780315a`
- Commit binding: `8deae604df5a7ca3e23887d3e98cc354b291add8` (bound)
- Record: 國語詞語考卷：可隨機抽 10～50 題（還沒考過的先出）、一頁 20 個詞（單字題 35）、長詞那排才加高；手動輸入或課次帶入的詞語可存成自訂詞單，沿用原有詞庫，不新增儲存鍵
- Validation boundary: 單元測試 exam_paper 6、lesson_words 16 全過；瀏覽器測試 24 項通過（Chromium、Chrome、WebKit、家庭站）；photo_practice_words 需要拍照元件，本機未跑，由 CI 驗證；Codex 獨立審查找到 1 項同音詞提早重複，已修並補測試
- Next action: PR 檢查通過後由擁有者決定是否合併；部署與其他更新一起，不另外部署
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:fb3151fba2dc73e546bc3ccef8d6a442c0abd699b7654dd3f54cd5768898408e -->
### Canonical memory checkpoint — cli-20261227-013531

- Writer: `governance_tools.memory_record`
- Record identity: `fb3151fba2dc73e546bc3ccef8d6a442c0abd699b7654dd3f54cd5768898408e`
- Commit binding: `e1e156676b881b3ea684dadb28391b9b16e53af9` (bound)
- Record: EDU-NEXT-10H-R5 完成教材關卡、離線候選與真人資料包。獨立審查發現舊 Hub 可能錯標版本，已修正並以舊 Hub 及正常產包複驗。候選覆蓋 46 碼，新增 24 種仍列 DRAFT。
- Validation boundary: artifacts/runtime/edu-next-r5/s07-independent-review.md；24,000 組獨立求解相符、181 項 Node 檢查及雙引擎紙本版面檢查。正向產包與舊 Hub 反例通過。
- Next action: Draft PR 驗證整合 CI，將資料包交由擁有者安排真人審閱。
- PLAN reconciliation: `updated`

<!-- memory_record_projection:review-log:915c1b57a90b7249cf95d8529b0e4f674270ecc9efedc7187f3caeaf985cbc40 -->
### Canonical memory checkpoint — cli-20261227-020653

- Writer: `governance_tools.memory_record`
- Record identity: `915c1b57a90b7249cf95d8529b0e4f674270ecc9efedc7187f3caeaf985cbc40`
- Commit binding: `fed678395ca1a46be821f18c93d9cb6a606bf63e` (bound)
- Record: EDU-NEXT-10H-R5 六種高年級候選依獨立補審更新為版本 2。修正首輪 CI 的答案卷反例。獨立差異複審未發現新的 P0 或 P1。24 種新增候選維持 DRAFT。
- Validation boundary: N-5-2 到 R-6-4 相關題型仍按逐題門檻裁定。24,000 組獨立求解與 181 項 Node 檢查通過，Chromium 和 WebKit 三輪驗證通過，種子 0000005d 重現舊測試失敗並通過修正版本。
- Next action: 以最終提交重驗離線包和 Draft PR CI，保留候選狀態。
- PLAN reconciliation: `not_applicable`

<!-- memory_record_projection:review-log:221884de765feb2d2be24da3ad5aef843ac70e668926ca5b506ca2ce350aa555 -->
### Canonical memory checkpoint — cli-20261227-113723

- Writer: `governance_tools.memory_record`
- Record identity: `221884de765feb2d2be24da3ad5aef843ac70e668926ca5b506ca2ce350aa555`
- Commit binding: `80e8b85c14fd912e6362fd923346a5fdeac9478b` (bound)
- Record: EDU-NEXT-10H-R6 五、六年級候選教材品質收斂審查完成：逐題對照數學領綱原文，撤下 7 種、改 19 種、R5 草稿 24 種全部改寫、新寫 11 種；46/46 碼各至少 3 種通過 Q1–Q7。更正 R4 的 26/46 完整說法。國語內容未改，只補言行一致的第二個辭典來源。
- Validation boundary: Node 166 項與國語 12 項通過；149 種各 1,000 組獨立求解一致；54 種改寫題的盲答、第二審 L01–L12 通過；149 種 A4 三輪 Chromium、WebKit 通過；hub/legacy 建置檢查通過。NOT CLAIMED：Q8 真人、真機、實體列印。
- Next action: 推送 PR 174（維持 Draft）等 CI；老師先看優先 30 種。未核准前不合併、不部署。
- PLAN reconciliation: `updated`
