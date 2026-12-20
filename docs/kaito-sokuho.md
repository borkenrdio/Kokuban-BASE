# 2027年度 解答速報の追加手順

1. 問題、個人名、採点結果がないことを確認した解答例のみを kaito-sokuho/2027/ に置く。ファイル名は「学校・回のkey-科目.pdf」。科目は kokugo / sansu / rika / shakai。
2. scripts/kaito-exams.json の updated を更新。exams の先頭に試験ごとに日付、正式学校名、府県、回、key、公開する科目だけを追加する。同じ試験で科目を追加する場合は既存の subjects を変更する。
3. scripts/kaito-schedule.txt の対応する予定を取り除き、必要なら別の日程を追加する。府県別に1月の代表日と学校名（略称）を半角空白で区切る。日程の参考は https://vmoshi.com/wp2/wp-content/uploads/2027-jh-nittei.pdf と各校の最新の募集要項。
4. リポジトリ直下で node scripts/build-kaito.mjs を実行。生成された kaito-sokuho/index.html の学校名、試験日と各PDFの内容・リンクを照合し、PDFとデータと生成HTMLをまとめて反映する。
5. お知らせを再掲する場合は scripts/information-announcements.json の kaito-sokuho-2027 の日付2か所を更新。microCMS連携でトップのNEWSとお知らせ一覧に反映される。グローバルナビには追加しない。
