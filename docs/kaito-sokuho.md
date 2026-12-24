# 2027年度 解答速報の追加手順

一覧の時刻は日本時間。岡山・海陽の初期8件はPDFを追加したGitコミットの日時を使用。以後はビルド時にPDFの変更を検出し、科目ごとに `pdfUpdates` に日時とハッシュを保存する。同じPDFを再ビルドしても時刻は変わらない。新しい学校を追加するときは他校の `pdfUpdates` をコピーしない。

入試日程欄は未掲載の回を「公開予定」と表示する。解答作成に着手した回は該当する試験の `preparing` を `true` にすると「解答作成中」に切り替わる。PDFの追加後は登録科目数と公開数を照合して公開状況を表示する。

## 1月に先行公開した8校

完成した解答例だけを `kaito-sokuho/2027/` に置く。学校・日付・科目をファイル名で指定する。例として灘の1日目の算数は `nada-0116-sansu.pdf`、2日目は `nada-0117-sansu.pdf`。科目は kokugo / sansu / rika / shakai。問題や受験生の個人情報を含むファイルは置かない。

| 学校 | ファイル名の先頭 | 対象科目 |
| --- | --- | --- |
| 灘 | nada-0116 / nada-0117 | 16日 国理算、17日 算国 |
| 甲陽学院 | koyo-0116 / koyo-0117 | 16日 国算理、17日 国算 |
| 神戸女学院 | kobe-jogakuin-0116 | 国算社理 |
| 洛星 | rakusei-0116 / rakusei-0117 | A・Bとも国算理社 |
| 高槻 | takatsuki-0116 / takatsuki-0117 | A 国算理社、B 国算理 |
| 大阪星光学院 | osaka-seiko-0116 | 国算理社 |
| 西大和学園 | nishiyamato-0117 | 本校4科・3科の国算理社 |
| 東大寺学園 | todaiji-0118 | 国算理社 |

PDFをmainへ反映すると既存のGitHub Actionsが学校別ページ、速報一覧、更新日、サイトマップを再生成する。手元で確認する場合は `node scripts/build-kaito.mjs` を実行する。公開後は科目ごとに日付・リンクとファイルの中身を照合する。学校のURLは変えない。画面での答え合わせも載せるときは `scripts/kaito-answers.json` に上表の先頭部分（例 `nada-0116`）をキーとして追加する。

## その他の学校

1. 問題、個人名、採点結果がないことを確認した解答例のみを kaito-sokuho/2027/ に置く。ファイル名は「学校・回のkey-科目.pdf」。科目は kokugo / sansu / rika / shakai。
2. scripts/kaito-exams.json の updated を更新。exams の先頭に試験ごとに日付、正式学校名、府県、回、key、公開する科目だけを追加する。同じ試験で科目を追加する場合は既存の subjects を変更する。
3. scripts/kaito-schedule.txt の対応する予定を取り除き、必要なら別の日程を追加する。府県別に1月の代表日と学校名（略称）を半角空白で区切る。日程の参考は https://vmoshi.com/wp2/wp-content/uploads/2027-jh-nittei.pdf と各校の最新の募集要項。
4. リポジトリ直下で node scripts/build-kaito.mjs を実行。生成された kaito-sokuho/index.html の学校名、試験日と各PDFの内容・リンクを照合し、PDFとデータと生成HTMLをまとめて反映する。
5. お知らせを再掲する場合は scripts/information-announcements.json の kaito-sokuho-2027 の日付2か所を更新。microCMS連携でトップのNEWSとお知らせ一覧に反映される。グローバルナビには追加しない。

学校別ページは同時に /kaito-sokuho/2027/{key}/ に生成される。short は正式な略称。scripts/kaito-answers.json に key、科目、大問順、各小問の番号と答えの順でデータを入れると、画面でも確認できる。サイトマップには新規の学校別URLも追加する（定期更新時は自動）。
