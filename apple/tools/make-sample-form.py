"""Draws the sample paper form (fictional Examplia EV-1) the Apple app ships with.
Planted mistakes: departure before arrival, passport valid < 6 months after arrival,
'Yes' to a past refusal with no details, 'Retired' with a monthly salary, and a
pre-ticked USD 149 'priority handling' add-on that is not an official fee."""
from PIL import Image, ImageDraw, ImageFont
import random, sys
W, H = 1240, 2010
PAPER, INK, BLUE, RULE = (246, 242, 232), (22, 32, 43), (38, 70, 170), (200, 192, 176)
img = Image.new('RGB', (W, H), PAPER)
d = ImageDraw.Draw(img)
random.seed(4)
for _ in range(9000):  # paper grain
    x, y = random.randrange(W), random.randrange(H); g = random.randint(-10, 6)
    d.point((x, y), fill=(PAPER[0] + g, PAPER[1] + g, PAPER[2] + g))
F = lambda w, s: ImageFont.truetype(f'/usr/share/fonts/opentype/inter/Inter-{w}.otf', s)
serif = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf', 40)
lab, val, small = F('Regular', 25), F('Medium', 27), F('Regular', 20)

d.rectangle([60, 60, W - 60, H - 60], outline=INK, width=3)
d.text((90, 90), 'REPUBLIC OF EXAMPLIA', font=serif, fill=INK)
d.text((90, 142), 'Application for a short-stay visa  ·  Form EV-1', font=F('SemiBold', 30), fill=INK)
d.text((90, 186), 'Fictional demo form for Fieldguide. Not a real government document. Write dates as DD/MM/YYYY.', font=small, fill=INK)
d.line([90, 226, W - 90, 226], fill=INK, width=2)

rows = [
    ('A. Personal details', None),
    ('Surname', 'OKAFOR'), ('Given names', 'Adaeze Grace'), ('Date of birth', '14/08/1958'), ('Nationality', 'Nigeria'),
    ('B. Travel document', None),
    ('Passport number', 'A07391842'), ('Date of issue', '02/06/2017'), ('Valid until', '01/06/2027'),
    ('C. Your journey', None),
    ('Visa category', 'Tourist, single entry'), ('Intended date of arrival', '12/03/2027'), ('Intended date of departure', '05/03/2027'),
    ('Address of accommodation in Examplia', 'Hotel Lumen, 4 Canal Street'),
    ('D. Work and money', None),
    ('Current occupational status', 'Retired'), ('Employer', ''), ('Monthly salary (USD)', '1200'),
    ('Means of subsistence available for the stay (USD)', '900'), ('Cost of travel and stay covered by', 'The applicant'),
    ('E. History', None),
    ('Have you ever been refused a visa or entry to any country?', 'Yes'), ('If yes, give details (country, year, reason)', ''),
]
y, n = 250, 1
for label, value in rows:
    if value is None:
        y += 18; d.text((90, y), label.upper(), font=F('Bold', 22), fill=INK); y += 44; continue
    text = f'{n}. {label}:'; d.text((90, y), text, font=lab, fill=INK)
    x = 90 + d.textlength(text, font=lab) + 16
    d.line([x - 6, y + 36, W - 90, y + 36], fill=RULE, width=2)
    if value: d.text((x, y - 2), value, font=val, fill=BLUE)
    y += 54; n += 1

y += 20; d.text((90, y), 'F. FEES', font=F('Bold', 22), fill=INK); y += 46
for checked, line in [(True, 'Visa fee, tourist single entry  USD 60'), (True, 'Priority handling by FastLane Visa Services Ltd  USD 149 (recommended)')]:
    d.text((90, y), f'[{"X" if checked else " "}] {line}', font=lab, fill=INK); y += 46
y += 20; d.text((90, y), 'G. DECLARATION', font=F('Bold', 22), fill=INK); y += 46
d.text((90, y), '[ ] I declare that the information given is true and complete.', font=lab, fill=INK); y += 60
d.text((90, y), 'Signature: ______________________      Date: ____________', font=lab, fill=INK)
img = img.rotate(-0.6, resample=Image.BICUBIC, fillcolor=PAPER)  # slightly crooked, like a photo of paper
img.save(sys.argv[1] if len(sys.argv) > 1 else 'sample-form.png', optimize=True)
