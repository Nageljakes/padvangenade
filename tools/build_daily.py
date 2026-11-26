#!/usr/bin/env python3
"""Build data/daily.json — 365 unique readings for the Today screen.

Curates 365 distinct, non-repeating passages across Old and New Testaments for
comfort, courage, wisdom, repentance, and honest South African life. Every
passage is resolved verbatim from Die Bybel in Afrikaans (1933/1953) and the
Berean Standard Bible (CC0) via tools/verses.fetch_passage.

Run:  python tools/build_daily.py
"""

import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import verses  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "data", "daily.json")

# (book, chapter, verse, vs_end_or_None, short label per language)
DAILY = [
    # 1–31: Anchor Promises & Comfort
    ("psa", 34, 17, 18, {"af": "Die Here hoor en is naby", "en": "The LORD hears and is near"}),
    ("jhn", 3, 16, 17, {"af": "God se liefde red", "en": "God’s love saves"}),
    ("php", 4, 13, None, {"af": "Krag in Christus", "en": "Strength in Christ"}),
    ("psa", 46, 1, 3, {"af": "God is ons toevlug", "en": "God is our refuge"}),
    ("isa", 41, 10, None, {"af": "Moenie bevrees wees nie", "en": "Do not be afraid"}),
    ("rom", 8, 28, None, {"af": "Alles werk ten goede mee", "en": "All things work together for good"}),
    ("psa", 23, 1, 3, {"af": "Die Here is my herder", "en": "The LORD is my shepherd"}),
    ("mat", 11, 28, 30, {"af": "Kom na My toe vir rus", "en": "Come to Me for rest"}),
    ("eph", 2, 8, 9, {"af": "Uit genade gered", "en": "Saved by grace"}),
    ("1co", 13, 4, 7, {"af": "Die aard van liefde", "en": "The character of love"}),
    ("psa", 51, 10, 12, {"af": "Skep vir my ’n rein hart", "en": "Create a clean heart"}),
    ("jhn", 14, 27, None, {"af": "Sy vrede vir jou hart", "en": "His peace for your heart"}),
    ("pro", 3, 5, 6, {"af": "Vertrou op die Here", "en": "Trust in the LORD"}),
    ("rom", 12, 1, 2, {"af": "Vernuwing van jou gemoed", "en": "Renewing of your mind"}),
    ("psa", 119, 105, None, {"af": "U Woord is ’n lamp", "en": "Your word is a lamp"}),
    ("2ti", 1, 7, None, {"af": "Krag, liefde en selfbeheersing", "en": "Power, love and self-control"}),
    ("luk", 12, 32, 34, {"af": "Waar jou skat is", "en": "Where your treasure is"}),
    ("heb", 12, 1, 2, {"af": "Volharding met die oog op Jesus", "en": "Endurance looking to Jesus"}),
    ("psa", 55, 22, 23, {"af": "Werp jou sorg op die Here", "en": "Cast your burden on the LORD"}),
    ("1pe", 5, 6, 7, {"af": "Werp al julle bekommernis op Hom", "en": "Cast all your anxiety on Him"}),
    ("mrk", 10, 27, None, {"af": "By God is alles moontlik", "en": "With God all is possible"}),
    ("psa", 37, 4, 5, {"af": "Verlustig jou in die Here", "en": "Delight in the LORD"}),
    ("jhn", 8, 36, None, {"af": "Die Seun maak waarlik vry", "en": "The Son sets truly free"}),
    ("col", 3, 23, 24, {"af": "Werk van harte vir die Here", "en": "Work heartily for the Lord"}),
    ("psa", 13, 1, 2, {"af": "Hoe lank, Here?", "en": "How long, LORD?"}),
    ("gen", 15, 6, None, {"af": "Geloof as geregtigheid gereken", "en": "Faith credited as righteousness"}),
    ("luk", 18, 27, None, {"af": "Moontlik by God", "en": "Possible with God"}),
    ("1jn", 4, 18, 19, {"af": "Volmaakte liefde dryf vrees uit", "en": "Perfect love casts out fear"}),
    ("psa", 121, 1, 2, {"af": "My hulp kom van die Here", "en": "My help comes from the LORD"}),
    ("rom", 15, 13, None, {"af": "Vreugde, vrede en hoop", "en": "Joy, peace and hope"}),
    ("mat", 5, 14, 16, {"af": "Julle is die lig van die wêreld", "en": "You are the light of the world"}),

    # 32–62: Shelter, Endurance & Morning Mercies
    ("psa", 43, 5, None, {"af": "Hoop op God, o my siel", "en": "Put your hope in God"}),
    ("eph", 4, 31, 32, {"af": "Vriendelik en vergewensgesind", "en": "Kind and forgiving"}),
    ("jhn", 16, 33, None, {"af": "Vrede midde-in verdrukking", "en": "Peace in trouble"}),
    ("pro", 22, 6, None, {"af": "Die pad van ’n kind", "en": "Train up a child"}),
    ("psa", 90, 12, None, {"af": "Leer ons ons dae tel", "en": "Teach us to number our days"}),
    ("act", 16, 31, None, {"af": "Glo in die Here Jesus", "en": "Believe in the Lord Jesus"}),
    ("mat", 6, 33, 34, {"af": "Soek eers die Koninkryk", "en": "Seek first the kingdom"}),
    ("1pe", 5, 8, 9, {"af": "Wees nugter en waaksaam", "en": "Be sober-minded and alert"}),
    ("psa", 147, 3, None, {"af": "Hy genees gebroke harte", "en": "He heals the brokenhearted"}),
    ("rom", 5, 8, None, {"af": "God bewys sy liefde aan ons", "en": "God shows His love for us"}),
    ("pro", 4, 23, None, {"af": "Bewaak jou hart", "en": "Guard your heart"}),
    ("jhn", 1, 4, 5, {"af": "Die lig skyn in die duisternis", "en": "Light shines in darkness"}),
    ("gal", 5, 1, None, {"af": "Vas in die vryheid van Christus", "en": "Stand firm in Christ’s freedom"}),
    ("psa", 62, 5, 6, {"af": "Wees stil tot God, my siel", "en": "Rest in God alone, my soul"}),
    ("jhn", 15, 5, None, {"af": "Bly in My", "en": "Remain in Me"}),
    ("psa", 103, 1, 5, {"af": "Loof die Here, o my siel", "en": "Praise the LORD, O my soul"}),
    ("heb", 11, 1, None, {"af": "Vaste vertroue in geloof", "en": "Assurance of faith"}),
    ("lam", 3, 22, 23, {"af": "Sy goedertierenheid eindig nooit", "en": "His mercies never fail"}),
    ("psa", 27, 1, None, {"af": "Die Here is my lig en heil", "en": "The LORD is my light"}),
    ("psa", 91, 1, 2, {"af": "Skuil by die Allerhoogste", "en": "Shelter of the Most High"}),
    ("psa", 121, 7, 8, {"af": "Die Here bewaar jou siel", "en": "The LORD guards your life"}),
    ("isa", 43, 1, 2, {"af": "Deur die waters gaan Hy saam", "en": "Through the waters with you"}),
    ("isa", 40, 29, 31, {"af": "Nuwe krag vir wie wag", "en": "Renewed strength for those who wait"}),
    ("jer", 29, 11, 12, {"af": "Gedagtes van vrede en hoop", "en": "Plans for hope and a future"}),
    ("jos", 1, 9, None, {"af": "Wees sterk en vol moed", "en": "Be strong and courageous"}),
    ("deu", 31, 6, None, {"af": "Hy sal jou nooit verlaat nie", "en": "He will never leave you"}),
    ("rom", 8, 1, 2, {"af": "Geen veroordeling in Christus", "en": "No condemnation in Christ"}),
    ("rom", 8, 38, 39, {"af": "Niks kan ons skei van Sy liefde", "en": "Nothing can separate us"}),
    ("2co", 1, 3, 4, {"af": "Die God van alle vertroosting", "en": "The God of all comfort"}),
    ("2co", 4, 8, 9, {"af": "Verdruk, maar nie radeloos nie", "en": "Hard pressed, not in despair"}),
    ("2co", 4, 16, 18, {"af": "Innerlik dag vir dag vernuwe", "en": "Renewed day by day"}),

    # 63–93: Grace, Prayer & Daily Courage
    ("2co", 12, 9, 10, {"af": "My genade is vir jou genoeg", "en": "My grace is sufficient"}),
    ("gal", 6, 9, 10, {"af": "Moenie moeg word om goed te doen", "en": "Do not grow weary of doing good"}),
    ("php", 4, 6, 7, {"af": "Gebed en die vrede van God", "en": "Prayer and God’s peace"}),
    ("heb", 4, 15, 16, {"af": "Genade op die regte tyd", "en": "Grace to help in time of need"}),
    ("heb", 13, 5, 6, {"af": "Ek sal jou nooit begewe nie", "en": "I will never forsake you"}),
    ("1jn", 1, 8, 9, {"af": "Hy vergewe en reinig", "en": "He forgives and cleanses"}),
    ("rev", 21, 3, 4, {"af": "Elke traan afgedroog", "en": "Every tear wiped away"}),
    ("mic", 6, 8, None, {"af": "Reg doen, liefde en nederigheid", "en": "Act justly, love mercy"}),
    ("neh", 8, 10, None, {"af": "Die blydskap in die Here", "en": "The joy of the LORD is your strength"}, 8, 11),
    ("psa", 4, 7, 8, {"af": "Veilig en rustig gaan slaap", "en": "Lie down and sleep in peace"}),
    ("psa", 16, 8, 9, {"af": "Hy is aan my regterhand", "en": "He is at my right hand"}),
    ("psa", 18, 1, 2, {"af": "Die Here is my rots en vesting", "en": "The LORD is my rock and fortress"}),
    ("psa", 19, 13, 14, {"af": "Bewaar van sonde; welbehaaglike woorde", "en": "Kept from sin; pleasing words"}),
    ("psa", 25, 4, 5, {"af": "Maak my U weë bekend", "en": "Make Your ways known to me"}),
    ("psa", 27, 13, 14, {"af": "Wag op die Here, wees sterk", "en": "Wait for the LORD, be strong"}),
    ("psa", 30, 5, None, {"af": "Smôrens is daar gejuig", "en": "Joy comes in the morning"}),
    ("psa", 31, 14, 15, {"af": "My tye is in U hand", "en": "My times are in Your hands"}),
    ("psa", 32, 7, 8, {"af": "U is my skuilplek", "en": "You are my hiding place"}),
    ("psa", 33, 20, 22, {"af": "Ons siel wag op die Here", "en": "Our soul waits for the LORD"}),
    ("psa", 37, 23, 24, {"af": "Die Here hou hom aan die hand", "en": "The LORD upholds his hand"}),
    ("psa", 40, 1, 3, {"af": "Uit die kuil op ’n rots", "en": "Out of the pit onto a rock"}),
    ("psa", 42, 10, 11, {"af": "Hoop op God te midde van smaad", "en": "Hope in God amid taunts"}),
    ("psa", 56, 3, 4, {"af": "Wanneer ek bang is, vertrou ek", "en": "When afraid, I trust You"}),
    ("psa", 61, 1, 3, {"af": "Lei my op ’n rots te hoog vir my", "en": "Lead me to the rock higher than I"}),
    ("psa", 63, 1, 3, {"af": "My siel dors na U", "en": "My soul thirsts for You"}),
    ("psa", 68, 5, 6, {"af": "Vader van wese, huis vir eensames", "en": "Father of the fatherless, home for the lonely"}),
    ("psa", 73, 25, 26, {"af": "Die rots van my hart", "en": "The strength of my heart"}),
    ("psa", 84, 11, 12, {"af": "Die Here is ’n son en skild", "en": "The LORD is a sun and shield"}),
    ("psa", 86, 5, 7, {"af": "Vol goedertierenheid en vergewensgesind", "en": "Abounding in loving devotion"}),
    ("psa", 91, 4, 5, {"af": "Onder Sy vleuels skuil jy", "en": "Refuge under His wings"}),
    ("psa", 94, 18, 19, {"af": "U troos verkwik my siel", "en": "Your consolation cheers my soul"}),

    # 94–124: Psalms of Praise, Guidance & Protection
    ("psa", 100, 4, 5, {"af": "Sy goedertierenheid is tot in ewigheid", "en": "His steadfast love endures forever"}),
    ("psa", 103, 11, 13, {"af": "So ver as die ooste van die weste", "en": "As far as the east from the west"}),
    ("psa", 107, 1, 2, {"af": "Loof die Here wat verlos", "en": "Give thanks to the LORD who redeems"}),
    ("psa", 116, 1, 2, {"af": "Die Here hoor my stem", "en": "The LORD hears my voice"}),
    ("psa", 118, 5, 6, {"af": "Die Here is vir my, ek vrees nie", "en": "The LORD is with me; I will not fear"}),
    ("psa", 119, 49, 50, {"af": "U belofte het my lewend gemaak", "en": "Your promise has given me life"}),
    ("psa", 119, 114, None, {"af": "U is my skuilplek en skild", "en": "You are my hiding place and shield"}),
    ("psa", 125, 1, 2, {"af": "Soos berge rondom Jerusalem", "en": "As the mountains surround Jerusalem"}),
    ("psa", 126, 5, 6, {"af": "Wie met trane saai, maai met gejuig", "en": "Those who sow in tears reap with joy"}),
    ("psa", 127, 1, 2, {"af": "Hy gee dit aan Sy beminde in die slaap", "en": "He gives sleep to those He loves"}),
    ("psa", 130, 5, 7, {"af": "Wag op die Here met verlossing", "en": "Wait for the LORD with redemption"}),
    ("psa", 138, 7, 8, {"af": "Die Here sal dit vir my voleindig", "en": "The LORD will fulfill His purpose for me"}),
    ("psa", 139, 7, 10, {"af": "Oral lei U hand my", "en": "Everywhere Your hand guides me"}),
    ("psa", 139, 13, 14, {"af": "Wonderbaarlik gevorm deur God", "en": "Fearfully and wonderfully made"}),
    ("psa", 139, 23, 24, {"af": "Deurgrond my, o God", "en": "Search me, O God"}),
    ("psa", 143, 8, None, {"af": "Laat my smôrens U goedertierenheid hoor", "en": "Let me hear Your love in the morning"}),
    ("psa", 145, 18, 19, {"af": "Die Here is naby almal wat Hom aanroep", "en": "The LORD is near to all who call"}),
    ("psa", 146, 7, 9, {"af": "Hy rig die neergeboënes op", "en": "He lifts up those bowed down"}),
    ("pro", 1, 7, None, {"af": "Die vrees van die Here is wysheid", "en": "Fear of the LORD is wisdom"}),
    ("pro", 2, 6, 8, {"af": "Die Here gee wysheid en beskerming", "en": "The LORD gives wisdom and guards"}),
    ("pro", 4, 18, None, {"af": "Die pad van die regverdige skyn al helderder", "en": "Path of the righteous shines brighter"}),
    ("pro", 10, 9, None, {"af": "Wie in opregtheid wandel, wandel veilig", "en": "Whoever walks in integrity walks securely"}),
    ("pro", 11, 2, None, {"af": "By nederiges is wysheid", "en": "With humility comes wisdom"}),
    ("pro", 12, 18, None, {"af": "Woorde van die wyse bring genesing", "en": "Tongue of the wise brings healing"}),
    ("pro", 12, 25, None, {"af": "’n Goeie woord maak ’n swaar hart bly", "en": "A kind word cheers a heavy heart"}),
    ("pro", 13, 20, None, {"af": "Gaan om met wyses", "en": "Walk with the wise"}),
    ("pro", 14, 29, 30, {"af": "’n Kalm hart gee lewe", "en": "A tranquil heart gives life"}),
    ("pro", 15, 1, None, {"af": "’n Sagte antwoord keer grimmigheid af", "en": "A gentle answer turns away wrath"}),
    ("pro", 16, 3, None, {"af": "Laat jou werke aan die Here oor", "en": "Commit your works to the LORD"}),
    ("pro", 16, 9, None, {"af": "Die Here rig sy voetstappe", "en": "The LORD directs his steps"}),
    ("pro", 17, 17, None, {"af": "’n Vriend het altyd lief", "en": "A friend loves at all times"}),

    # 125–155: Wisdom, Pentateuch & Historical Books
    ("pro", 18, 10, None, {"af": "Die Naam van die Here is ’n sterk toring", "en": "The name of the LORD is a strong tower"}),
    ("pro", 19, 11, None, {"af": "Verstand maak lankmoedig", "en": "Wisdom makes one slow to anger"}),
    ("pro", 24, 16, None, {"af": "Al val hy sewe maal, hy staan weer op", "en": "Falls seven times, rises again"}),
    ("pro", 27, 17, None, {"af": "Yster slyp yster", "en": "Iron sharpens iron"}),
    ("pro", 28, 13, None, {"af": "Wie sonde bely en laat vaar, vind barmhartigheid", "en": "He who confesses and forsakes finds mercy"}),
    ("pro", 31, 8, 9, {"af": "Spreek vir die weerlose", "en": "Speak up for the helpless"}),
    ("ecc", 3, 1, 4, {"af": "Alles het ’n bepaalde tyd", "en": "A time for everything"}),
    ("ecc", 4, 9, 10, {"af": "Twee is beter as een", "en": "Two are better than one"}),
    ("gen", 1, 27, None, {"af": "Na God se beeld geskape", "en": "Created in God’s image"}),
    ("gen", 28, 15, None, {"af": "Ek is met jou waar jy ook gaan", "en": "I am with you wherever you go"}),
    ("gen", 50, 20, None, {"af": "God het dit ten goede gedink", "en": "God intended it for good"}),
    ("exo", 14, 13, 14, {"af": "Die Here sal vir julle stry", "en": "The LORD will fight for you"}),
    ("exo", 15, 2, None, {"af": "Die Here is my krag en psalm", "en": "The LORD is my strength and song"}),
    ("exo", 33, 14, None, {"af": "My aangesig sal saamgaan", "en": "My Presence will go with you"}),
    ("exo", 34, 6, 7, {"af": "Barmhartige en genadige God", "en": "Compassionate and gracious God"}),
    ("num", 6, 24, 26, {"af": "Die Here seën en beskerm jou", "en": "The LORD bless and keep you"}),
    ("deu", 4, 29, 31, {"af": "Hy is ’n barmhartige God", "en": "He is a merciful God"}),
    ("deu", 6, 4, 7, {"af": "Hê die Here lief met jou hele hart", "en": "Love the LORD with all your heart"}),
    ("deu", 31, 8, None, {"af": "Die Here trek voor jou uit", "en": "The LORD goes before you"}),
    ("deu", 33, 27, None, {"af": "Ewige arms onder jou", "en": "Everlasting arms underneath"}),
    ("jos", 1, 8, None, {"af": "Oordink die Woord dag en nag", "en": "Meditate on the Word day and night"}),
    ("jos", 24, 15, None, {"af": "Ek en my huis, ons sal die Here dien", "en": "As for me and my house, we will serve the LORD"}),
    ("rut", 1, 16, None, {"af": "Trou wat saamloop", "en": "Faithful love that stays"}),
    ("1sa", 2, 2, None, {"af": "Geen rots soos onse God nie", "en": "No rock like our God"}),
    ("1sa", 16, 7, None, {"af": "Die Here sien die hart aan", "en": "The LORD looks at the heart"}),
    ("1sa", 30, 6, None, {"af": "Versterk jouself in die Here", "en": "Strengthen yourself in the LORD"}),
    ("2sa", 22, 31, 33, {"af": "God se weg is volmaak", "en": "God’s way is perfect"}),
    ("1ki", 19, 11, 12, {"af": "Die gesuis van ’n sagte koelte", "en": "The sound of a gentle whisper"}),
    ("2ch", 7, 14, None, {"af": "Verootmoediging en genesing van die land", "en": "Humility and healing of the land"}),
    ("2ch", 16, 9, None, {"af": "Die Here se oë deurloop die hele aarde", "en": "Eyes of the LORD range across the earth"}),
    ("2ch", 20, 15, None, {"af": "Die stryd behoort aan God", "en": "The battle belongs to God"}),

    # 156–186: Job & Major Prophets
    ("job", 1, 21, None, {"af": "Die Naam van die Here sy geloofd", "en": "Blessed be the name of the LORD"}),
    ("job", 19, 25, None, {"af": "Ek weet my Verlosser leef", "en": "I know my Redeemer lives"}),
    ("job", 42, 2, None, {"af": "Geen plan van U kan verhinder word nie", "en": "No plan of Yours can be thwarted"}),
    ("isa", 1, 17, 18, {"af": "Soek die reg, word gewas soos sneeu", "en": "Seek justice, made white as snow"}),
    ("isa", 9, 6, None, {"af": "Vredevors en Wonderbare Raadsman", "en": "Prince of Peace and Wonderful Counselor"}),
    ("isa", 12, 2, None, {"af": "God is my heil, ek vertrou", "en": "God is my salvation, I will trust"}),
    ("isa", 26, 3, 4, {"af": "Volkome vrede vir wie op U vertrou", "en": "Perfect peace for the steadfast mind"}),
    ("isa", 30, 15, None, {"af": "In stilheid en vertroue lê julle krag", "en": "In quietness and trust is your strength"}),
    ("isa", 30, 18, None, {"af": "Die Here wag om genadig te wees", "en": "The LORD longs to be gracious"}),
    ("isa", 40, 11, None, {"af": "Soos ’n herder dra Hy die lammers", "en": "Like a shepherd He carries the lambs"}),
    ("isa", 40, 28, None, {"af": "Die ewige God word nie moeg nie", "en": "The everlasting God never grows tired"}),
    ("isa", 41, 13, None, {"af": "Ek gryp jou regterhand", "en": "I take hold of your right hand"}),
    ("isa", 43, 18, 19, {"af": "Kyk, Ek maak iets nuuts", "en": "See, I am doing a new thing"}),
    ("isa", 43, 25, None, {"af": "Ek delg jou oortredinge uit", "en": "I blot out your transgressions"}),
    ("isa", 46, 4, None, {"af": "Tot die grysheid toe sal Ek dra", "en": "Even to your gray hairs I will carry you"}),
    ("isa", 49, 15, 16, {"af": "In my handpalms het Ek jou gegraveer", "en": "I have engraved you on My palms"}),
    ("isa", 53, 4, 5, {"af": "Deur Sy wonde het daar genesing gekom", "en": "By His wounds we are healed"}),
    ("isa", 54, 10, None, {"af": "My verbond van vrede sal nie wankel nie", "en": "My covenant of peace will not be shaken"}),
    ("isa", 54, 17, None, {"af": "Geen wapen teen jou sal slaag nie", "en": "No weapon formed against you will prosper"}),
    ("isa", 55, 1, 2, {"af": "Kom na die waters sonder geld", "en": "Come to the waters without money"}),
    ("isa", 55, 6, 7, {"af": "Hy vergewe oorvloedig", "en": "He abundantly pardons"}),
    ("isa", 55, 8, 9, {"af": "God se gedagtes is hoër as ons s’n", "en": "God’s thoughts are higher than ours"}),
    ("isa", 58, 11, None, {"af": "Soos ’n goed besproeide tuin", "en": "Like a well-watered garden"}),
    ("isa", 61, 1, 3, {"af": "Skoonheid vir as, vreugde vir rou", "en": "Beauty for ashes, joy for mourning"}),
    ("jer", 1, 5, None, {"af": "Voor jou geboorte geken", "en": "Known before you were formed"}),
    ("jer", 17, 7, 8, {"af": "’n Boom by die waterstrome", "en": "A tree planted by water"}),
    ("jer", 30, 17, None, {"af": "Ek sal jou gesondheid herstel", "en": "I will restore your health"}),
    ("jer", 31, 3, None, {"af": "Met ewige liefde het Ek jou liefgehad", "en": "Loved with an everlasting love"}),
    ("jer", 32, 17, None, {"af": "Niks is vir U te wonderbaar nie", "en": "Nothing is too hard for You"}),
    ("jer", 33, 3, None, {"af": "Roep My aan en Ek sal jou antwoord", "en": "Call to Me and I will answer"}),
    ("lam", 3, 24, 26, {"af": "Dit is goed om stil op die Here te wag", "en": "Good to wait quietly for the LORD"}),

    # 187–217: Ezekiel, Daniel, Minor Prophets & Matthew
    ("ezk", 36, 26, None, {"af": "’n Nuwe hart en ’n nuwe gees", "en": "A new heart and a new spirit"}),
    ("dan", 3, 17, 18, {"af": "Trou selfs in die vuuroond", "en": "Faithful even in the furnace"}),
    ("hos", 6, 1, 3, {"af": "Hy het geslaan en Hy sal verbind", "en": "He will bind up our wounds"}),
    ("jol", 2, 12, 13, {"af": "Keer terug met julle hele hart", "en": "Return with all your heart"}),
    ("jol", 2, 25, 26, {"af": "Herstel van verlore jare", "en": "Restoration of lost years"}),
    ("amo", 5, 24, None, {"af": "Laat reg en geregtigheid stroom", "en": "Let justice and righteousness roll"}),
    ("jon", 2, 1, 2, {"af": "Uit die diepte het ek geroep", "en": "Out of distress I called"}),
    ("mic", 7, 7, 8, {"af": "Al het ek geval, ek staan weer op", "en": "Though I have fallen, I will rise"}),
    ("mic", 7, 18, 19, {"af": "Hy werp ons sondes in die diepte van die see", "en": "He casts our sins into the sea"}),
    ("nam", 1, 7, None, {"af": "Die Here is goed, ’n vesting in benoudheid", "en": "The LORD is good, a stronghold in trouble"}),
    ("hab", 2, 3, None, {"af": "Wag daarop, dit sal kom", "en": "Wait for it, it will surely come"}),
    ("hab", 3, 17, 18, {"af": "Al bloei die vyeboom nie, ek juig in die Here", "en": "Though the fig tree does not bud, I rejoice"}),
    ("zep", 3, 17, None, {"af": "Hy juig oor jou met blydskap", "en": "He rejoices over you with singing"}),
    ("zec", 4, 6, None, {"af": "Nie deur krag nie, maar deur My Gees", "en": "Not by might, but by My Spirit"}),
    ("mal", 3, 6, None, {"af": "Ek, die Here, het nie verander nie", "en": "I the LORD do not change"}),
    ("mat", 5, 3, 6, {"af": "Salig is die armes en treurendes", "en": "Blessed are the poor and those who mourn"}),
    ("mat", 5, 7, 9, {"af": "Barmhartiges, reines en vredemakers", "en": "Merciful, pure in heart, peacemakers"}),
    ("mat", 5, 44, 45, {"af": "Bid vir wie julle vervolg", "en": "Pray for those who persecute you"}),
    ("mat", 6, 9, 13, {"af": "Die Ons Vader-gebed", "en": "The Lord’s Prayer"}),
    ("mat", 6, 25, 26, {"af": "Kyk na die voëls van die hemel", "en": "Look at the birds of the air"}),
    ("mat", 7, 7, 8, {"af": "Bid, soek en klop", "en": "Ask, seek, and knock"}),
    ("mat", 7, 24, 25, {"af": "’n Huis gebou op die rots", "en": "A house built on the rock"}),
    ("mat", 10, 29, 31, {"af": "Julle is meer werd as baie mossies", "en": "You are worth more than many sparrows"}),
    ("mat", 18, 21, 22, {"af": "Sewe-en-sewentig maal vergewe", "en": "Forgive seventy-seven times"}),
    ("mat", 22, 37, 39, {"af": "Die grootste gebod: liefde", "en": "The greatest command: love"}),
    ("mat", 28, 19, 20, {"af": "Ek is met julle al die dae", "en": "I am with you always"}),
    ("mrk", 4, 39, 40, {"af": "Swyg, wees stil!", "en": "Quiet! Be still!"}),
    ("mrk", 9, 23, 24, {"af": "Ek glo, kom my ongeloof te hulp", "en": "I believe; help my unbelief"}),
    ("mrk", 11, 24, 25, {"af": "Bid in geloof en vergewe", "en": "Pray in faith and forgive"}),
    ("luk", 1, 37, None, {"af": "Geen ding is by God onmoontlik nie", "en": "Nothing is impossible with God"}),
    ("luk", 4, 18, 19, {"af": "Goeie nuus vir die armes en gevangenes", "en": "Good news to the poor and captives"}),

    # 218–248: Luke, John & Acts
    ("luk", 6, 31, None, {"af": "Doen aan ander wat jy wil hê", "en": "Do to others as you would have them do"}),
    ("luk", 6, 37, 38, {"af": "Vergewe en gee mildelik", "en": "Forgive and give generously"}),
    ("luk", 12, 15, None, {"af": "Lewe bestaan nie uit oorvloed besittings nie", "en": "Life is not in abundance of possessions"}),
    ("luk", 15, 20, None, {"af": "Die Vader hardloop die verlore kind tegemoet", "en": "The Father runs to the returning child"}),
    ("luk", 18, 1, None, {"af": "Altyd bid en nie moedeloos word nie", "en": "Always pray and never lose heart"}),
    ("luk", 23, 34, None, {"af": "Vader, vergeef hulle", "en": "Father, forgive them"}),
    ("jhn", 1, 12, 13, {"af": "Kinders van God geword", "en": "Given the right to become children of God"}),
    ("jhn", 1, 16, None, {"af": "Genade op genade ontvang", "en": "Grace upon grace received"}),
    ("jhn", 6, 35, None, {"af": "Ek is die brood van die lewe", "en": "I am the bread of life"}),
    ("jhn", 6, 37, None, {"af": "Ek sal hom nooit uitwerp nie", "en": "I will never drive away"}),
    ("jhn", 8, 12, None, {"af": "Ek is die lig van die wêreld", "en": "I am the light of the world"}),
    ("jhn", 8, 31, 32, {"af": "Die waarheid sal julle vrymaak", "en": "The truth will set you free"}),
    ("jhn", 10, 10, 11, {"af": "Lewe in oorvloed by die Goeie Herder", "en": "Abundant life from the Good Shepherd"}),
    ("jhn", 10, 27, 29, {"af": "Niemand ruk my skape uit My hand nie", "en": "No one snatches them from My hand"}),
    ("jhn", 11, 25, 26, {"af": "Ek is die opstanding en die lewe", "en": "I am the resurrection and the life"}),
    ("jhn", 11, 35, 36, {"af": "Jesus het geween by graf en verdriet", "en": "Jesus wept at the grave"}),
    ("jhn", 13, 34, 35, {"af": "’n Nuwe gebod: hê mekaar lief", "en": "A new command: love one another"}),
    ("jhn", 14, 1, 3, {"af": "Laat julle hart nie ontsteld word nie", "en": "Do not let your hearts be troubled"}),
    ("jhn", 14, 6, None, {"af": "Ek is die weg, die waarheid en die lewe", "en": "I am the way, the truth, and the life"}),
    ("jhn", 14, 16, 17, {"af": "Die Trooster bly vir ewig by julle", "en": "The Helper stays with you forever"}),
    ("jhn", 15, 9, 11, {"af": "Bly in My liefde vir volkome blydskap", "en": "Abide in My love for full joy"}),
    ("jhn", 17, 15, 17, {"af": "Bewaar hulle van die Bose", "en": "Protect them from the evil one"}),
    ("jhn", 20, 29, None, {"af": "Salig is die wat nie gesien het nie en tog glo", "en": "Blessed are those who believe without seeing"}),
    ("act", 1, 8, None, {"af": "Krag deur die Heilige Gees", "en": "Power through the Holy Spirit"}),
    ("act", 2, 21, None, {"af": "Elkeen wat die Here aanroep, word gered", "en": "Everyone who calls on the Lord is saved"}),
    ("act", 4, 12, None, {"af": "Saligheid in geen ander naam nie", "en": "Salvation in no other name"}),
    ("act", 10, 34, 35, {"af": "God het geen aanneming van die persoon nie", "en": "God shows no partiality"}),
    ("act", 17, 26, 28, {"af": "Hy is nie ver van een van ons nie", "en": "He is not far from each of us"}),
    ("act", 20, 24, None, {"af": "Volbring my loopbaan met blydskap", "en": "Finish the race with joy"}),
    ("act", 20, 35, None, {"af": "Saliger om te gee as om te ontvang", "en": "More blessed to give than to receive"}),

    # 249–279: Romans & 1–2 Corinthians
    ("rom", 5, 1, 2, {"af": "Vrede by God deur geloof", "en": "Peace with God through faith"}),
    ("rom", 5, 3, 5, {"af": "Verdrukking werk volharding en hoop", "en": "Suffering produces perseverance and hope"}),
    ("rom", 6, 23, None, {"af": "Die genadegawe van God is die ewige lewe", "en": "The gift of God is eternal life"}),
    ("rom", 8, 14, 16, {"af": "Geen gees van slawerny nie, maar kinders", "en": "Not a spirit of slavery, but children"}),
    ("rom", 8, 18, None, {"af": "Die huidige lyding weeg nie op teen die heerlikheid", "en": "Present suffering cannot compare to glory"}),
    ("rom", 8, 26, 27, {"af": "Die Gees pleit vir ons met onuitspreeklike sugtinge", "en": "The Spirit intercedes for us"}),
    ("rom", 8, 31, 32, {"af": "As God vir ons is, wie kan teen ons wees?", "en": "If God is for us, who can be against us?"}),
    ("rom", 10, 9, 10, {"af": "Bely met jou mond en glo met jou hart", "en": "Confess with your mouth and believe"}),
    ("rom", 12, 6, 8, {"af": "Verskillende gawes in een liggaam", "en": "Different gifts in one body"}),
    ("rom", 12, 9, 10, {"af": "Liefde sonder geveinsdheid", "en": "Love without hypocrisy"}),
    ("rom", 12, 12, None, {"af": "Verbly in die hoop, volhard in gebed", "en": "Rejoice in hope, persist in prayer"}),
    ("rom", 12, 17, 19, {"af": "Oorwin kwaad, laat wraak aan God", "en": "Leave vengeance to God"}),
    ("rom", 12, 21, None, {"af": "Oorwin die kwaad deur die goeie", "en": "Overcome evil with good"}),
    ("rom", 13, 14, None, {"af": "Beklee julle met die Here Jesus Christus", "en": "Put on the Lord Jesus Christ"}),
    ("rom", 14, 17, 19, {"af": "Strewe na vrede en onderlinge opbou", "en": "Pursue peace and mutual edification"}),
    ("1co", 1, 10, None, {"af": "Wees eensgesind sonder skeuring", "en": "Be united without division"}),
    ("1co", 6, 12, None, {"af": "Ek sal my nie deur iets laat oorheers nie", "en": "I will not be mastered by anything"}),
    ("1co", 6, 18, 20, {"af": "Julle liggaam is ’n tempel van die Gees", "en": "Your body is a temple of the Spirit"}),
    ("1co", 10, 13, None, {"af": "God gee ook uitkoms in versoeking", "en": "God provides a way out of temptation"}),
    ("1co", 13, 8, 13, {"af": "Geloof, hoop en liefde — die grootste is liefde", "en": "Faith, hope, and love — greatest is love"}),
    ("1co", 15, 57, 58, {"af": "Standvastig en onbeweeglik in die Here", "en": "Steadfast and immovable in the Lord"}),
    ("1co", 16, 13, 14, {"af": "Waak, staan in die geloof, doen alles in liefde", "en": "Watch, stand firm, do all in love"}),
    ("2co", 1, 8, 10, {"af": "Sodat ons nie op onsself vertrou nie, maar op God", "en": "That we rely not on ourselves, but on God"}),
    ("2co", 3, 17, 18, {"af": "Waar die Gees van die Here is, daar is vryheid", "en": "Where the Spirit is, there is freedom"}),
    ("2co", 5, 7, None, {"af": "Ons wandel deur geloof, nie deur aanskouing nie", "en": "We walk by faith, not by sight"}),
    ("2co", 5, 17, 19, {"af": "In Christus is iemand ’n nuwe skepsel", "en": "In Christ, a new creation"}),
    ("2co", 9, 6, 8, {"af": "God het ’n blymoedige gewer lief", "en": "God loves a cheerful giver"}),
    ("2co", 10, 4, 5, {"af": "Elke gedagte gevange neem onder Christus", "en": "Take every thought captive to Christ"}),
    ("gal", 2, 20, None, {"af": "Christus leef in my", "en": "Christ lives in me"}),
    ("gal", 3, 28, None, {"af": "Almal een in Christus Jesus", "en": "All one in Christ Jesus"}),
    ("gal", 5, 13, 14, {"af": "Dien mekaar deur die liefde", "en": "Serve one another through love"}),

    # 280–310: Galatians, Ephesians, Philippians, Colossians & Thessalonians
    ("gal", 5, 22, 23, {"af": "Die vrug van die Gees", "en": "The fruit of the Spirit"}),
    ("gal", 6, 2, None, {"af": "Dra mekaar se laste", "en": "Carry one another’s burdens"}),
    ("eph", 1, 7, None, {"af": "Verlossing en vergifnis deur Sy bloed", "en": "Redemption and forgiveness through His blood"}),
    ("eph", 2, 10, None, {"af": "Sy maaksel, geskape vir goeie werke", "en": "His workmanship, created for good works"}),
    ("eph", 2, 14, None, {"af": "Hy is ons vrede wat mure afbreek", "en": "He is our peace who tears down walls"}),
    ("eph", 3, 16, 19, {"af": "Gewortel en gegrond in liefde", "en": "Rooted and grounded in love"}),
    ("eph", 3, 20, 21, {"af": "Hy kan oneindig meer doen as wat ons bid", "en": "Able to do far more than we ask"}),
    ("eph", 4, 2, 3, {"af": "Verdra mekaar in nederigheid en vrede", "en": "Bear with one another in peace"}),
    ("eph", 4, 26, 27, {"af": "Moenie die son laat ondergaan oor toorn nie", "en": "Do not let the sun set on anger"}),
    ("eph", 4, 29, None, {"af": "Woorde wat opbou en genade gee", "en": "Words that build up and give grace"}),
    ("eph", 5, 15, 16, {"af": "Koop die tyd uit, wandel wys", "en": "Make the most of the time, walk wisely"}),
    ("eph", 6, 4, None, {"af": "Ouers: moenie kinders verbitter nie", "en": "Parents: do not provoke your children"}),
    ("eph", 6, 10, 11, {"af": "Beklee julle met die volle wapenrusting", "en": "Put on the full armor of God"}),
    ("php", 1, 6, None, {"af": "Hy wat ’n goeie werk begin het, sal dit voleindig", "en": "He who began a good work will complete it"}),
    ("php", 2, 3, 5, {"af": "Dieselfde gesindheid as Christus Jesus", "en": "Same mindset as Christ Jesus"}),
    ("php", 3, 13, 14, {"af": "Vergeet wat agter is, strek uit na voor", "en": "Forgetting what is behind, straining forward"}),
    ("php", 4, 4, 5, {"af": "Verbly julle altyd; die Here is naby", "en": "Rejoice always; the Lord is near"}),
    ("php", 4, 8, 9, {"af": "Bedink wat waar, eerbaar en lieflik is", "en": "Think on whatever is true and lovely"}),
    ("php", 4, 11, 12, {"af": "Tevrede in oorvloed én gebrek", "en": "Content in plenty and in want"}),
    ("php", 4, 19, None, {"af": "My God sal elke behoefte vervul", "en": "My God will supply all your needs"}),
    ("col", 1, 13, 14, {"af": "Verlos uit die mag van die duisternis", "en": "Rescued from the domain of darkness"}),
    ("col", 2, 6, 7, {"af": "Gewortel en opgebou in Christus", "en": "Rooted and built up in Christ"}),
    ("col", 3, 12, 13, {"af": "Beklee met ontferming en vergifnis", "en": "Clothed with compassion and forgiveness"}),
    ("col", 3, 15, 17, {"af": "Laat die vrede van Christus heers", "en": "Let the peace of Christ rule"}),
    ("1th", 4, 13, 14, {"af": "Nie treur soos mense sonder hoop nie", "en": "Do not grieve like those without hope"}),
    ("1th", 5, 11, None, {"af": "Bemoedig en bou mekaar op", "en": "Encourage and build one another up"}),
    ("1th", 5, 16, 18, {"af": "Verbly altyd, bid sonder ophou, dank in alles", "en": "Rejoice always, pray continually, give thanks"}),
    ("1th", 5, 23, 24, {"af": "Hy wat julle roep, is getrou", "en": "He who calls you is faithful"}),
    ("2th", 3, 3, None, {"af": "Die Here sal julle versterk en bewaar", "en": "The Lord will strengthen and guard you"}),
    ("2th", 3, 16, None, {"af": "Die Here van die vrede gee julle altyd vrede", "en": "The Lord of peace give you peace always"}),

    # 311–365: Pastoral Epistles, General Epistles & Revelation
    ("1ti", 1, 15, 16, {"af": "Christus het gekom om sondaars te red", "en": "Christ came to save sinners"}),
    ("1ti", 4, 12, None, {"af": "Wees ’n voorbeeld vir die gelowiges", "en": "Set an example for the believers"}),
    ("1ti", 5, 8, None, {"af": "Sorg vir jou eie huisgesin", "en": "Provide for your own household"}),
    ("1ti", 6, 6, 8, {"af": "Godsaligheid met vergenoegdheid is groot wins", "en": "Godliness with contentment is great gain"}),
    ("1ti", 6, 10, None, {"af": "Geldgierigheid is ’n wortel van alle euwels", "en": "Love of money is a root of all kinds of evil"}),
    ("2ti", 2, 13, None, {"af": "As ons ontrou is, Hy bly getrou", "en": "If we are faithless, He remains faithful"}),
    ("2ti", 3, 16, 17, {"af": "Die hele Skrif bekwaam ons vir elke goeie werk", "en": "All Scripture equips for every good work"}),
    ("2ti", 4, 7, 8, {"af": "Die goeie stryd gestry, die geloof behou", "en": "Fought the good fight, kept the faith"}),
    ("tit", 2, 11, 12, {"af": "Die reddende genade leer ons nugter lewe", "en": "Saving grace trains us to live uprightly"}),
    ("tit", 3, 4, 5, {"af": "Nie deur werke nie, maar deur Sy barmhartigheid", "en": "Not by works, but by His mercy"}),
    ("heb", 2, 18, None, {"af": "Hy wat self versoek is, kan help", "en": "Having suffered temptation, He can help"}),
    ("heb", 4, 12, None, {"af": "Die Woord van God is lewend en kragtig", "en": "The word of God is living and active"}),
    ("heb", 6, 19, None, {"af": "’n Anker van die siel, veilig en vas", "en": "An anchor for the soul, firm and secure"}),
    ("heb", 10, 23, 25, {"af": "Hou vas aan die belydenis, moenie byeenkomste versuim nie", "en": "Hold fast to hope, meet together"}),
    ("heb", 11, 6, None, {"af": "Hy is ’n beloner van die wat Hom soek", "en": "He rewards those who earnestly seek Him"}),
    ("heb", 12, 11, 13, {"af": "Tugtiging bring vreedsame vrug van geregtigheid", "en": "Discipline yields peaceful fruit of righteousness"}),
    ("heb", 12, 14, None, {"af": "Jaag die vrede met almal na", "en": "Pursue peace with everyone"}),
    ("heb", 13, 8, None, {"af": "Jesus Christus is gister en vandag dieselfde", "en": "Jesus Christ is the same yesterday and today"}),
    ("jas", 1, 2, 4, {"af": "Beproewing van geloof werk lydsaamheid", "en": "Testing of faith produces perseverance"}),
    ("jas", 1, 5, 6, {"af": "Bid in geloof om wysheid van God", "en": "Ask God in faith for wisdom"}),
    ("jas", 1, 12, None, {"af": "Salig is die man wat versoeking verdra", "en": "Blessed is the one who endures trial"}),
    ("jas", 1, 17, None, {"af": "Elke goeie gawe kom van bo", "en": "Every good gift is from above"}),
    ("jas", 1, 19, 20, {"af": "Gou om te hoor, stadig om kwaad te word", "en": "Quick to listen, slow to anger"}),
    ("jas", 4, 7, 8, {"af": "Nader tot God, en Hy sal tot julle nader", "en": "Draw near to God, and He will draw near"}),
    ("jas", 5, 16, None, {"af": "Bely mekaar julle misdade en bid vir mekaar", "en": "Confess to one another and pray"}),
    ("1pe", 1, 3, 4, {"af": "’n Lewende hoop en onverganklike erfenis", "en": "A living hope and imperishable inheritance"}),
    ("1pe", 1, 6, 7, {"af": "Geloof gelouter soos goud deur vuur", "en": "Faith refined like gold by fire"}),
    ("1pe", 2, 9, None, {"af": "’n Uitverkore geslag, uit die duisternis geroep", "en": "A chosen people, called out of darkness"}),
    ("1pe", 2, 24, None, {"af": "Hy het ons sondes op die hout gedra", "en": "He bore our sins on the tree"}),
    ("1pe", 3, 7, None, {"af": "Behandel jou eggenoot met eer en begrip", "en": "Live with your spouse with honor"}),
    ("1pe", 3, 15, None, {"af": "Bereid om met sagmoedigheid rekenskap te gee", "en": "Ready to explain hope with gentleness"}),
    ("1pe", 4, 8, None, {"af": "Die liefde bedek ’n menigte van sondes", "en": "Love covers a multitude of sins"}),
    ("1pe", 5, 10, None, {"af": "Ná kort lyding sal Hy julle self bevestig", "en": "After brief suffering He will restore you"}),
    ("2pe", 1, 3, 4, {"af": "Kosbare beloftes aan ons geskenk", "en": "Precious and magnificent promises"}),
    ("2pe", 3, 9, None, {"af": "Die Here is lankmoedig en wil hê almal kom tot bekering", "en": "The Lord is patient, wanting all to repent"}),
    ("1jn", 1, 7, None, {"af": "Die bloed van Jesus reinig van alle sonde", "en": "The blood of Jesus cleanses from all sin"}),
    ("1jn", 2, 1, 2, {"af": "Ons het ’n Voorspraak by die Vader", "en": "We have an Advocate with the Father"}),
    ("1jn", 3, 1, None, {"af": "Kyk watter groot liefde dat ons kinders genoem word", "en": "How great the love that we are called children"}),
    ("1jn", 3, 18, None, {"af": "Laat ons liefhê met daad en in waarheid", "en": "Let us love in action and in truth"}),
    ("1jn", 4, 4, None, {"af": "Hy wat in julle is, is groter", "en": "He who is in you is greater"}),
    ("1jn", 4, 7, 8, {"af": "God is liefde", "en": "God is love"}),
    ("1jn", 5, 4, 5, {"af": "Ons geloof oorwin die wêreld", "en": "Our faith overcomes the world"}),
    ("1jn", 5, 14, 15, {"af": "As ons iets volgens Sy wil vra, hoor Hy ons", "en": "If we ask according to His will, He hears"}),
    ("jud", 1, 24, 25, {"af": "Magtig om julle van struikeling te bewaar", "en": "Able to keep you from stumbling"}),
    ("rev", 1, 8, None, {"af": "Die Alfa en die Omega, wat was en is en kom", "en": "The Alpha and the Omega"}),
    ("rev", 3, 20, None, {"af": "Ek staan by die deur en Ek klop", "en": "I stand at the door and knock"}),
    ("rev", 7, 16, 17, {"af": "Die Lam lei hulle na lewende waterfonteine", "en": "The Lamb leads to springs of living water"}),
    ("rev", 12, 11, None, {"af": "Oorwin deur die bloed van die Lam", "en": "Overcame by the blood of the Lamb"}),
    ("rev", 21, 5, 6, {"af": "Kyk, Ek maak alles nuut", "en": "Behold, I make all things new"}),
    ("rev", 22, 17, None, {"af": "Wie dors het, kom neem die water verniet", "en": "Let the thirsty take the free gift of water"}),

    # 361–365: Closing Doxology & Benediction
    ("psa", 119, 11, None, {"af": "U Woord in my hart gebêre", "en": "Your word hidden in my heart"}),
    ("isa", 40, 8, None, {"af": "Die Woord van ons God bly vir ewig", "en": "The word of our God stands forever"}),
    ("psa", 150, 6, None, {"af": "Alles wat asem het, loof die Here", "en": "Let everything that has breath praise the LORD"}),
    ("psa", 113, 2, 3, {"af": "Van sonsopgang tot sonsondergang geloofd", "en": "Praised from rising to setting of the sun"}),
    ("isa", 60, 1, 2, {"af": "Staan op, word verlig, jou lig kom", "en": "Arise, shine, for your light has come"}),
    ("rom", 11, 36, None, {"af": "Uit Hom en deur Hom en tot Hom is alle dinge", "en": "From Him and through Him and to Him are all things"}),
    ("2co", 13, 14, None, {"af": "Genade, liefde en gemeenskap met jou", "en": "Grace, love, and fellowship with you"}),
]


def main():
    if len(DAILY) != 365:
        print(f"BUILD FAILED: expected 365 DAILY entries, got {len(DAILY)}", file=sys.stderr)
        return 1

    entries = []
    seen_coords = set()
    seen_refs = set()
    errors = []

    for idx, item in enumerate(DAILY, 1):
        book, ch, vs, vs_end, field = item[:5]
        af_ch = item[5] if len(item) > 5 else None
        af_vs = item[6] if len(item) > 6 else None
        coord = (book, int(ch), int(vs), int(vs_end) if vs_end is not None else None)
        if coord in seen_coords:
            errors.append(f"Day {idx}: duplicate coordinate {coord}")
            continue
        seen_coords.add(coord)

        try:
            text = verses.fetch_passage(book, ch, vs, vs_end=vs_end, af_ch=af_ch, af_vs=af_vs)
        except Exception as exc:  # noqa: BLE001
            errors.append(f"Day {idx} {book} {ch}:{vs}-{vs_end} -> {exc}")
            continue

        ref_key = (text["ref_af"], text["ref_en"])
        if ref_key in seen_refs:
            errors.append(f"Day {idx}: duplicate resolved ref {ref_key}")
            continue
        seen_refs.add(ref_key)

        ratio = len(text["af"]) / max(len(text["en"]), 1)
        if ratio < 0.45 or ratio > 2.2:
            errors.append(f"Day {idx} {ref_key}: abnormal AF/EN ratio {ratio:.2f}")
            continue

        entries.append(
            {
                "field": dict(field),
                "af": {"ref": text["ref_af"], "text": text["af"]},
                "en": {"ref": text["ref_en"], "text": text["en"]},
                "loc": text["loc"],
            }
        )

    if errors:
        print("BUILD FAILED - daily errors:", file=sys.stderr)
        for e in errors:
            print("  " + e, file=sys.stderr)
        return 1

    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump({"entries": entries}, fh, ensure_ascii=False, indent=1)

    print(f"wrote {OUT} with {len(entries)} entries ({len(seen_coords)} unique passages)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
