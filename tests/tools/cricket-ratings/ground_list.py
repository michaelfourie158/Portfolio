# key | name | city | country | how the records spell it | biggest ground of its country (hosts finals)
import re
L='''newlands|Newlands|Cape Town|South Africa|Newlands
centurion|SuperSport Park|Centurion|South Africa|SuperSport Park
wanderers|The Wanderers|Johannesburg|South Africa|Wanderers Stadium|1
kingsmead|Kingsmead|Durban|South Africa|Kingsmead
st-georges|St George's Park|Gqeberha|South Africa|St George's Park
bloemfontein|Mangaung Oval|Bloemfontein|South Africa|Mangaung Oval
paarl|Boland Park|Paarl|South Africa|Boland Park
wankhede|Wankhede Stadium|Mumbai|India|Wankhede
eden-gardens|Eden Gardens|Kolkata|India|Eden Gardens
dharamsala|HPCA Stadium|Dharamsala|India|Himachal Pradesh
chennai|Chepauk|Chennai|India|Chidambaram
bengaluru|Chinnaswamy Stadium|Bengaluru|India|Chinnaswamy
ahmedabad|Narendra Modi Stadium|Ahmedabad|India|Narendra Modi|1
delhi|Arun Jaitley Stadium|Delhi|India|Feroz Shah Kotla|Arun Jaitley
hyderabad|Rajiv Gandhi Stadium|Hyderabad|India|Rajiv Gandhi International Stadium
mohali|PCA Stadium|Mohali|India|Mohali
nagpur|VCA Stadium|Nagpur|India|Jamtha
mcg|Melbourne Cricket Ground|Melbourne|Australia|Melbourne Cricket Ground|1
scg|Sydney Cricket Ground|Sydney|Australia|Sydney Cricket Ground
adelaide|Adelaide Oval|Adelaide|Australia|Adelaide Oval
gabba|The Gabba|Brisbane|Australia|Brisbane Cricket Ground
perth|Perth Stadium|Perth|Australia|Perth Stadium
hobart|Bellerive Oval|Hobart|Australia|Bellerive
lords|Lord's|London|England|Lord's|1
oval|The Oval|London|England|The Oval$|Kennington
edgbaston|Edgbaston|Birmingham|England|Edgbaston
old-trafford|Old Trafford|Manchester|England|Old Trafford
trent-bridge|Trent Bridge|Nottingham|England|Trent Bridge
headingley|Headingley|Leeds|England|Headingley
southampton|The Rose Bowl|Southampton|England|Rose Bowl
durham|Riverside Ground|Chester-le-Street|England|Riverside
cardiff|Sophia Gardens|Cardiff|England|Sophia Gardens
eden-park|Eden Park|Auckland|New Zealand|Eden Park, Auckland|1
basin-reserve|Basin Reserve|Wellington|New Zealand|Basin Reserve
wellington-stadium|Wellington Regional Stadium|Wellington|New Zealand|Westpac Stadium|Sky Stadium
hagley-oval|Hagley Oval|Christchurch|New Zealand|Hagley Oval
hamilton|Seddon Park|Hamilton|New Zealand|Seddon Park
bay-oval|Bay Oval|Mount Maunganui|New Zealand|Bay Oval
dunedin|University Oval|Dunedin|New Zealand|University Oval, Dunedin
napier|McLean Park|Napier|New Zealand|McLean Park
gaddafi|Gaddafi Stadium|Lahore|Pakistan|Gaddafi|1
karachi|National Stadium|Karachi|Pakistan|National Stadium, Karachi|National Bank Cricket Arena
rawalpindi|Rawalpindi Cricket Stadium|Rawalpindi|Pakistan|Rawalpindi
multan|Multan Cricket Stadium|Multan|Pakistan|Multan
faisalabad|Iqbal Stadium|Faisalabad|Pakistan|Iqbal Stadium
premadasa|R Premadasa Stadium|Colombo|Sri Lanka|Premadasa|1
pallekele|Pallekele Stadium|Kandy|Sri Lanka|Pallekele
galle|Galle International Stadium|Galle|Sri Lanka|Galle International
ssc|Sinhalese Sports Club|Colombo|Sri Lanka|Sinhalese
p-sara|P Sara Oval|Colombo|Sri Lanka|Saravanamuttu
dambulla|Rangiri Dambulla Stadium|Dambulla|Sri Lanka|Rangiri
hambantota|Sooriyawewa Stadium|Hambantota|Sri Lanka|Sooriyawewa
kensington|Kensington Oval|Bridgetown, Barbados|West Indies|Kensington Oval|1
queens-park|Queen's Park Oval|Port of Spain, Trinidad|West Indies|Queen's Park Oval
sabina|Sabina Park|Kingston, Jamaica|West Indies|Sabina
antigua|Sir Vivian Richards Stadium|North Sound, Antigua|West Indies|Vivian Richards
st-lucia|Daren Sammy Stadium|Gros Islet, St Lucia|West Indies|Darren Sammy|Beausejour|Daren Sammy
st-kitts|Warner Park|Basseterre, St Kitts|West Indies|Warner Park
guyana|Providence Stadium|Providence, Guyana|West Indies|Providence
grenada|National Cricket Stadium|St George's, Grenada|West Indies|St George's, Grenada'''
G={}
for l in L.split('\n'):
    p=l.split('|');big=p[-1]=='1';G[p[0]]=dict(name=p[1],city=p[2],country=p[3],big=big,re=re.compile('|'.join(p[4:-1] if big else p[4:])))
def find(v): return next((k for k,g in G.items() if g['re'].search(v)),None)
