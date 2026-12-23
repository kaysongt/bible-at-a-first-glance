"""Build the Portuguese Teens review PDF from the reader. Requires reportlab."""
import json
from pathlib import Path
from datetime import date, timedelta
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import simpleSplit
from reportlab.pdfbase.pdfmetrics import stringWidth

dist = Path(__file__).resolve().parents[1] / "dist"
source = (dist/"pt-teens.js").read_text(encoding="utf8")
books = json.loads(source.split(" = ", 1)[1].strip().removesuffix(";"))
assert len(books) == 365
target = dist/"books/365-dias-de-upgrade-adolescentes.pdf"
W, H, M = 490, 750, 33
paper, plum, rust, sand, ink = "#FFF9F1", "#472037", "#973F2C", "#F3D4B7", "#30232B"
months = "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split()
c = Canvas(str(target), pagesize=(W, H), invariant=1, lang="pt-PT")
c.setTitle("365 Dias de Upgrade | Devocional para adolescentes")
c.setAuthor("Dr. Kay Ijisesan")
c.setSubject("Tradução para português em revisão")
def fill(color):
    c.setFillColor(HexColor(color))
def text(x,y,s,font,size,color,align="left"):
    fill(color)
    c.setFont(font,size)
    {"left":c.drawString,"center":c.drawCentredString,"right":c.drawRightString}[align](x,y,s)
def line(x,y,right,color=sand):
    c.setStrokeColor(HexColor(color))
    c.setLineWidth(.8)
    c.line(x,y,right,y)
fill("#FFD2AE")
c.rect(0,0,W,H,stroke=0,fill=1)
fill("#FFF1BF")
c.circle(355,350,91,stroke=0,fill=1)
for color,h,off in [("#F19C6B",322,-105),("#CA6448",266,120),("#973F42",236,-92),("#683147",186,83),(plum,157,-55)]:
    fill(color)
    p=c.beginPath()
    p.moveTo(0,0)
    p.lineTo(0,h)
    p.curveTo(160,h+off,270,h-off,490,h+off*.28)
    p.lineTo(W,0)
    p.close()
    c.drawPath(p,stroke=0,fill=1)
text(40,686,"D E V O C I O N A L   /   A D O L E S C E N T E S","Helvetica-Bold",10,plum)
line(40,664,W-40,"#AA5643")
text(37,576,"365 Dias","Times-Bold",76,plum)
text(37,505,"de Upgrade","Times-Italic",71,plum)
text(42,454,"Dr. Kay Ijisesan","Helvetica",17,plum)
text(40,86,"EDIÇÃO EM PORTUGUÊS","Helvetica-Bold",10,sand)
text(40,59,"Tradução assistida por IA, em revisão.","Times-Roman",14,paper)
text(40,38,"Textos bíblicos em tradução livre. Obra original © 2026 Kay Ijisesan.","Times-Roman",11,paper)
c.showPage()
def layout(title,blocks,size):
    y=H-66
    rows=[]
    for kind,s in [('title',title)]+blocks:
        font,scale,leading,space,color={
          'title':('Times-Bold',1.98,1.07,0,plum),
          'v':('Times-Italic',1.12,1.22,.9,rust),
          'r':('Helvetica-Bold',.75,1.22,.34,rust),
          'p':('Times-Roman',1,1.205,.31,ink),
          'h':('Helvetica-Bold',.77,1.23,.70,rust)
        }[kind]
        if kind in ('h','r'):s=s.upper()
        s=s.replace('\u202f',' ').replace('\xa0',' ').replace('\u2011','-').replace('\u2010','-')
        s.encode('cp1252')
        sz=size*scale
        y-=space*size
        for part in simpleSplit(s,font,sz,W-2*M):
            assert stringWidth(part,font,sz)<=W-2*M+0.1,part
            y-=sz*leading
            rows.append((M,y,part,font,sz,color))
        if kind=='r':y-=size*.62
    return rows
smallest=14
for n,(title,blocks) in enumerate(books,1):
    day=date(2025,1,1)+timedelta(days=n-1)
    fill(paper)
    c.rect(0,0,W,H,stroke=0,fill=1)
    fill(rust)
    c.rect(0,H-5,W*n/365,5,stroke=0,fill=1)
    date_label=f"{day.day} de {months[day.month-1]}"
    if day.day==1:
        c.bookmarkPage(str(n))
        c.addOutlineEntry(months[day.month-1].capitalize(),str(n))
    text(M,H-35,date_label.upper(),"Helvetica-Bold",10,rust)
    text(W-M,H-35,f"DIA {n} / 365","Helvetica",9,plum,"right")
    line(M,H-49,W-M)
    for k in range(55,34,-1):
        rows=layout(title,blocks,k/4)
        if rows[-1][1]>56:break
    else:raise ValueError(f"Overflow on day {n}")
    smallest=min(smallest,k/4)
    for row in rows:text(*row)
    line(M,39,W-M)
    text(M,21,"365 DIAS DE UPGRADE    /    ADOLESCENTES","Helvetica-Bold",7.6,plum)
    text(W-M,21,"Tradução em revisão","Helvetica-Oblique",8.8,rust,"right")
    c.showPage()
c.save()
print("Built",target.name,"with 365 daily pages. Minimum body type",smallest,"pt.")

