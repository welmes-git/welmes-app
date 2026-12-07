from pathlib import Path
from html import escape
from reportlab.pdfgen import canvas
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_RIGHT, TA_CENTER
from reportlab.lib import colors
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.pagesizes import A4

ROOT=Path('/Users/kimmingyu/Developer/WELMES/app')
OUT=ROOT/'output/pdf/SUN_FLORE_卸販売価格設計案_日本語_2026-10-26.pdf'
pdfmetrics.registerFont(TTFont('JP','/Users/kimmingyu/Library/Fonts/BIZUDPGothic-Regular.ttf'))
pdfmetrics.registerFont(TTFont('JP-Bold','/Users/kimmingyu/Library/Fonts/BIZUDPGothic-Bold.ttf'))
pdfmetrics.registerFontFamily('JP',normal='JP',bold='JP-Bold',italic='JP',boldItalic='JP-Bold')
INK=colors.HexColor('#23212C');PURPLE=colors.HexColor('#69428B');LIGHT=colors.HexColor('#F4EFF8');LINE=colors.HexColor('#DDD6E3');GRAY=colors.HexColor('#64606C')
PAGE_W,PAGE_H=A4;WIDTH=PAGE_W-84
styles={
 'title':ParagraphStyle('title',fontName='JP-Bold',fontSize=21,leading=29,textColor=INK,wordWrap='CJK',spaceAfter=8),
 'sub':ParagraphStyle('sub',fontName='JP',fontSize=10,leading=16,textColor=GRAY,wordWrap='CJK',spaceAfter=16),
 'h1':ParagraphStyle('h1',fontName='JP-Bold',fontSize=15.2,leading=22,textColor=PURPLE,wordWrap='CJK',spaceAfter=12),
 'h2':ParagraphStyle('h2',fontName='JP-Bold',fontSize=10.8,leading=17,textColor=INK,wordWrap='CJK',spaceBefore=10,spaceAfter=5),
 'body':ParagraphStyle('body',fontName='JP',fontSize=9.2,leading=15.8,textColor=INK,wordWrap='CJK',spaceAfter=7),
 'small':ParagraphStyle('small',fontName='JP',fontSize=8.0,leading=13,textColor=GRAY,wordWrap='CJK',spaceAfter=6),
 'cell':ParagraphStyle('cell',fontName='JP',fontSize=8.1,leading=12.3,textColor=INK,wordWrap='CJK'),
 'head':ParagraphStyle('head',fontName='JP-Bold',fontSize=7.7,leading=11.5,textColor=colors.white,wordWrap='CJK'),
 'number':ParagraphStyle('number',fontName='JP',fontSize=8.1,leading=12.3,textColor=INK,alignment=TA_RIGHT,wordWrap='CJK'),
 'code':ParagraphStyle('code',fontName='JP',fontSize=8.0,leading=13,textColor=INK,wordWrap='CJK',spaceAfter=6),
}
story=[];translated=[]
def p(text,style='body'):
 story.append(Paragraph(text,styles[style]));translated.append(text.replace('<br/>','\n'))
def h(text):p(text,'h2')
def gap(n=6):story.append(Spacer(1,n))
def table(headers,rows,widths,numeric=(),highlight=None):
 data=[[Paragraph(escape(v).replace('\n','<br/>'),styles['head']) for v in headers]]
 for row in rows:data.append([Paragraph(escape(str(v)).replace('\n','<br/>'),styles['number' if i in numeric else 'cell']) for i,v in enumerate(row)])
 t=Table(data,colWidths=widths,repeatRows=1,hAlign='LEFT')
 cmds=[('BACKGROUND',(0,0),(-1,0),PURPLE),('VALIGN',(0,0),(-1,-1),'MIDDLE'),('TOPPADDING',(0,0),(-1,-1),7),('BOTTOMPADDING',(0,0),(-1,-1),7),('LEFTPADDING',(0,0),(-1,-1),7),('RIGHTPADDING',(0,0),(-1,-1),7),('LINEBELOW',(0,0),(-1,0),.4,PURPLE),('LINEBELOW',(0,1),(-1,-1),.4,LINE),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,colors.HexColor('#FAF9FB')])]
 if highlight is not None:cmds.append(('BACKGROUND',(0,highlight+1),(-1,highlight+1),LIGHT))
 t.setStyle(TableStyle(cmds));story.append(t);gap(8)
 translated.append(' | '.join(headers));translated.extend(' | '.join(map(str,row)) for row in rows)
def callout(title,text):
 box=Table([[Paragraph(title,styles['h2'])],[Paragraph(text,styles['body'])]],colWidths=[WIDTH])
 box.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,-1),LIGHT),('BOX',(0,0),(-1,-1),.6,LINE),('LEFTPADDING',(0,0),(-1,-1),12),('RIGHTPADDING',(0,0),(-1,-1),12),('TOPPADDING',(0,0),(-1,0),7),('BOTTOMPADDING',(0,-1),(-1,-1),7)]));story.append(box);gap(10);translated.extend([title,text])
def newpage():story.append(PageBreak());translated.append('\n---\n')

p('SUN FLORE 280ml<br/>卸販売価格設計案','title')
p('経営判断・社内検討用 | 2026年10月26日 | 日本語版','sub')
callout('提案の要点','1本8,800円、3本25,500円、6本49,200円、12本96,000円（すべて税別）。<br/>基本提案は6本セット。24本以上は取引条件に応じて個別見積もりとします。')
p('01　価格の確認結果と根拠','h1')
p('<b>対象商品：</b>サンフローレナチュラルトリートメントシャンプー 280ml<br/><b>JAN：</b>4595434919012　<b>WELMES商品ID：</b>5997')
table(['日本の参考小売価格・税別','消費税10%込みの参考価格','WELMES仕入単価・税別'],[['13,000円','14,300円','6,000円']],[WIDTH/3]*3)
p('<b>小売価格の確認：</b>ETONETの公開商品一覧に、同一JANの商品が「小売価格13,000円＋税」と掲載されています。標準税率10%を適用すると、税込参考価格は14,300円です。[1][2]')
p('<b>メーカー希望小売価格との区別：</b>メーカー発行の正式な価格表は未入手です。入手までは「日本の参考小売価格」と表記し、メーカーが正式に定めた希望小売価格やWELMESの従来販売価格とは表示しません。')
p('<b>補助資料：</b>Yahoo!フリマの同商品名・280mlの出品説明にも「定価1本14,300円（税込）」との記載があります。ただし、個人出品者の記述のため、補助資料として扱います。[3]')
p('<b>実売価格：</b>楽天市場の検索資料には、SUN FLORE 280mlが11,000円から販売される例があります。クーポン、セット構成、送料、在庫およびJANの照合で条件が変わるため、定価ではなく実売参考価格として扱います。旧SUN NAHORU 300ml／JAN 4948136000012の価格比較は、本商品の価格根拠に含めません。[4][5]')
p('<b>仕入価格：</b>WELMES側の確認による仕入単価は1本6,000円（税別）です。仕入請求書、仕入送料、梱包費、決済・為替条件は別途確認が必要です。')
p('取扱区分：社内限定。仕入原価・利益情報を含みます。本書は調査・設計案であり、販売価格・商品設定・在庫・契約・本番サイトへの反映は行っていません。','small')

newpage()
p('02　販売オプションと運用ルール','h1')
p('販売価格はすべて日本円・税別です。国際送料、輸入国の税金、関税、通関費用は含みません。3本・6本・12本はWELMESが設定する注文単位であり、メーカーの出荷ケース入数や工場梱包単位を意味しません。')
table(['注文単位','1本単価','販売合計','仕入原価\n合計','商品売上\n総利益','売上\n総利益率','単品比\n値引率'],[
 ['1本／初回確認','8,800円','8,800円','6,000円','2,800円','31.8%','-'],
 ['3本／少量導入','8,500円','25,500円','18,000円','7,500円','29.4%','3.4%'],
 ['6本／推奨導入','8,200円','49,200円','36,000円','13,200円','26.8%','6.8%'],
 ['12本／継続発注','8,000円','96,000円','72,000円','24,000円','25.0%','9.1%'],
 ['24本以上','個別見積','個別見積','本数×\n6,000円','実費を反映','別途計算','自動割引\nなし'],
 ],[86,61,67,67,75,59,WIDTH-415],numeric=(1,2,3,4,5,6),highlight=2)
h('利益率の定義')
p('商品売上総利益率 ＝（税別商品売上高 − 税別商品仕入原価）÷ 税別商品売上高。利益を原価で割るマークアップ率とは異なります。上表は物流、決済、為替、返品、人件費および固定費を控除する前の数値であり、純利益ではありません。')
h('初回導入とセット選択')
p('上記4種類を同時に表示し、6本セットに「推奨導入数量」を付記します。初期選択数量は0とし、注文は顧客が明示的に選択した内容に従います。')
p('各オプションは固定単価で計算し、注文全体の合計本数で自動的に単価を変更しません。例えば、単品を6本選ぶと52,800円、6本セットを1組選ぶと49,200円です。「6本セットなら3,600円お得」と案内し、決済前に選択内容と合計を明確に表示します。')
h('日本国内の課税取引における税込参考額')
table(['オプション','税別合計','消費税10%込み'],[['1本','8,800円','9,680円'],['3本','25,500円','28,050円'],['6本','49,200円','54,120円'],['12本','96,000円','105,600円']],[WIDTH*.33,WIDTH*.33,WIDTH*.34],numeric=(1,2))
p('上記は国内課税取引の参考計算です。海外注文に日本の消費税10%を一律加算する方針ではありません。実際の課税は取引形態と既存の受注システムの計算に従います。','small')

newpage()
p('03　再販売採算と費用感応度','h1')
h('バイヤー側の再販売余地')
p('税別の再販売価格を13,000円とした場合と、実売参考価格の税込11,000円（税別10,000円）に合わせる場合を比較します。以下は運賃、通関費、販売チャネル手数料および仕向国の税金を含まない商品売上総利益率です。再販売価格はバイヤーが決定します。')
table(['仕入オプション','バイヤーの\n1本仕入単価','税別13,000円で\n再販売する場合','税別10,000円で\n再販売する場合'],[['1本','8,800円','32.3%','12.0%'],['3本','8,500円','34.6%','15.0%'],['6本','8,200円','36.9%','18.0%'],['12本','8,000円','38.5%','20.0%']],[100,110,150,WIDTH-360],numeric=(1,2,3))
p('単品は商品評価・初回確認用、6本から12本は再販売用として提案します。国際送料は別途見積もりとし、参考小売価格との値差だけで競争力や販売成果・利益率を保証しません。')
h('付帯費用を織り込んだ試算')
p('実際の料率が未確定のため、決済・為替等の変動費を商品売上の5%、入荷物流・梱包費の配賦額を1本300円と仮定します。実際の費用率を示すものではありません。')
table(['1本販売単価','付帯費用控除後の\n1本当たり限界利益','商品売上に対する\n限界利益率'],[['8,800円','2,060円','23.4%'],['8,500円','1,775円','20.9%'],['8,200円','1,490円','18.2%'],['8,000円','1,300円','16.3%']],[WIDTH*.30,WIDTH*.36,WIDTH*.34],numeric=(0,1,2))
p('限界利益 ＝ 販売単価 − 6,000円 − 販売単価×5% − 300円。実際の決済手数料が送料・税金にもかかる場合や、取引ごとの固定手数料がある場合は追加で反映します。国際運賃は別途請求する前提であり、運賃の未回収分は上記に含みません。','small')
callout('自動販売の最低単価は8,000円を推奨','上記仮定で限界利益率15%を確保する最低単価：<br/>(6,000 + 300) / (1 - 0.05 - 0.15) = <b>7,875円</b><br/>これは税・送料を除いた商品代金に対する試算であり、純利益率の目標ではありません。')
p('24本以上でも原則として同じ下限を適用します。1本7,800円以下の契約価格は、銀行振込による前払い、実際の手数料削減および物流条件を確認した上で個別見積もりとします。6,000円販売では商品原価しか回収できないため、通常の販売オプションにはしません。数量割引とクーポン・会員割引・注文金額割引の併用は行いません。')

newpage()
p('04　商品・受注システムへの反映案','h1')
p('登録する値の単位と公開範囲を区別し、売価と仕入原価を混同しない設計とします。既存のセット注文構造は再利用できます。')
h('基準価格と原価の保存先')
p('<b>参考小売価格：</b><font size="8">products.original_price = 13000</font>（1本当たり・税別）。表示は「日本の参考小売価格14,300円（税込）／13,000円（税別）」とします。')
p('<b>基本バイヤー販売価格：</b><font size="8">products.wholesale_price = 8800</font>（1本当たり・税別）。この項目に仕入原価6,000円を入れません。')
p('<b>管理者専用の仕入原価：</b>6,000円（税別）。既存の仕入見積・原価管理用の管理者専用保存先を確認してから記録します。公開src/data、public、ブラウザーJS、公開API／SSR、バイヤー向けダウンロードに含めません。元の設計書もデプロイ対象外のdocs/内で保管します。')
h('オプションに保存する金額はセット全体の合計')
p('<font size="8">set_options</font>内の<font size="8">wholesalePrice</font>と<font size="8">originalPrice</font>は1本単価ではなく、当該オプション全体の金額です。','small')
table(['オプションID例','unitsPerSet\n本数／組','wholesalePrice\n税別販売合計','originalPrice\n税別参考小売合計'],[['SUN_FLORE_1','1','8,800','13,000'],['SUN_FLORE_3','3','25,500','39,000'],['SUN_FLORE_6','6','49,200','78,000'],['SUN_FLORE_12','12','96,000','156,000']],[135,95,140,WIDTH-370],numeric=(1,2,3))
h('表示と割引のルール')
p('商品共通の単一discount項目で各オプションの割引率を表しません。公開参考価格と会員価格の税区分をそろえ、セット割引は「単品価格比」で計算します。メーカーの正式価格表を入手するまでは、定価の取り消し線や「メーカー定価からXX%引き」の自動表示を行わないよう画面を調整します。')
h('受注時の再計算と在庫管理')
p('受注サーバーでオプションID、単価、セット合計、注文数量および実物本数を再計算し、価格と構成のスナップショットを注文に保存します。単品とセットを混在させた場合も、在庫は「注文組数×1組当たり本数」の合計で確認します。')
h('問い合わせ専用状態の解除条件')
p('現在のquote-onlyは、価格、オプション、実在庫または有効な供給可能数量、販売条件を合わせて検証してから解除します。在庫0を架空の数量で置き換えず、価格を決めただけで受注可能な状態にはしません。供給確認が残る場合は見積もり問い合わせを継続できます。')

newpage()
p('05　導入手順と参照資料','h1')
h('導入の順序')
for n,text in enumerate([
 '直接取引先ブランドの正式な価格表、実際のケース入数、単品出荷の可否を確認します。',
 '税別仕入単価6,000円に追加される国内運賃、梱包費、決済手数料および実際の供給可能数量を確認します。',
 '1本・3本・6本・12本の売価と税・送料表示を設定し、承認済み事業者会員の画面で単価とセット合計を確認します。',
 '単品・セット混合注文、在庫引当・減算、割引の重複防止、公開画面への原価非送信を検証した上で、本番に反映します。'],1):p(f'<b>{n}.</b> {text}')
h('参照資料（調査基準日：2026年10月26日）')
refs=[
 ('[1] ETONET／ヘアケア商品一覧','同一JAN 4595434919012の小売価格13,000円＋税。','https://etoile-kaito.com/lp/beauty/haircare/'),
 ('[2] 国税庁／消費税および地方消費税の税率','標準税率10%。','https://www.nta.go.jp/taxes/shiraberu/taxanswer/shohi/6303.htm'),
 ('[3] Yahoo!フリマ／SUN FLORE 280ml出品ページ','「定価1本14,300円（税込）」の補助情報。個人出品。','https://paypayfleamarket.yahoo.co.jp/item/z659356500'),
 ('[4] 楽天市場／美と健康のライフラボ・ヘアケア一覧','SUN FLORE 280ml、11,000円からの販売例。','https://item.rakuten.co.jp/life-labo1/c/0000000131/'),
 ('[5] 楽天市場／グラスゴー・シャンプー一覧','SUN FLORE 280ml、11,000円の販売例が検索資料に掲載。','https://item.rakuten.co.jp/roomania/c/0000000377/'),
 ('[6] 楽天市場／リラの女王様・指定商品ページ','元の商品確認用資料。価格調査時はタイムアウトのため、定価の追加根拠には使用していません。','https://item.rakuten.co.jp/lila-q/2026081901/'),
]
for title,note,url in refs:
 p(f'<b>{escape(title)}</b><br/>{escape(note)}<br/><link href="{escape(url,quote=True)}" color="#69428B">{escape(url)}</link>','small')
p('実売情報は網羅的な最安値調査ではありません。価格、在庫、セット内容、送料等は変動します。本書の数値は確認済み情報と明示した仮定を区別して記載しています。','small')
callout('決裁用の提案価格','1本：8,800円　／　3本：25,500円<br/>6本：49,200円　／　12本：96,000円<br/>いずれも税別。24本以上は条件別見積もり。')
p('本書は元の詳細設計案を日本語化した社内検討資料です。メーカー正式価格の未確認事項と付帯費用の仮定を含みます。仕入原価・利益情報の社外配布にはご注意ください。','small')

class NumberedCanvas(canvas.Canvas):
 def __init__(self,*a,**kw):super().__init__(*a,**kw);self._saved=[]
 def showPage(self):self._saved.append(dict(self.__dict__));self._startPage()
 def save(self):
  count=len(self._saved)
  for state in self._saved:
   self.__dict__.update(state);self.decorate(count);super().showPage()
  super().save()
 def decorate(self,count):
  self.setStrokeColor(LINE);self.setLineWidth(.5);self.line(42,PAGE_H-40,PAGE_W-42,PAGE_H-40);self.line(42,40,PAGE_W-42,40)
  self.setFont('JP',7.2);self.setFillColor(GRAY);self.drawString(42,PAGE_H-29,'WELMES  |  SUN FLORE  |  価格設計案')
  self.setFillColor(PURPLE);self.drawRightString(PAGE_W-42,PAGE_H-29,'社内限定・原価情報を含む')
  self.setFillColor(GRAY);self.drawString(42,26,'2026.10.26  /  日本語版  /  検討案')
  self.drawRightString(PAGE_W-42,26,f'{self._pageNumber} / {count}')

doc=SimpleDocTemplate(str(OUT),pagesize=A4,rightMargin=42,leftMargin=42,topMargin=57,bottomMargin=55,title='SUN FLORE 280ml 卸販売価格設計案（日本語版）',author='WELMES',subject='社内検討用：参考小売価格、仕入原価、販売オプション、採算および導入設計',pageCompression=1)
doc.build(story,canvasmaker=NumberedCanvas)
(ROOT/'docs/sun-flore/pricing-design-2026-10-26-ja.txt').write_text('\n\n'.join(translated),encoding='utf-8')
print(OUT)
