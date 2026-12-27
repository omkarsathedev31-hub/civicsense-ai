"""Hand-written multilingual vocabulary for the offline text rules.

This is NOT a trained model. It is a transparent keyword method used when Gemini
is not configured or fails, and every response that uses it says so.
Terms are matched as lower-case substrings, so stems cover inflected forms.
"""

CATEGORY_TERMS = {
    "ROAD_DAMAGE": {
        "pothole": 3, "pot hole": 3, "road damage": 3, "damaged road": 3, "broken road": 3, "asphalt": 2,
        "tarmac": 2, "crater": 2, "speed breaker": 1.5, "road": 1, "crack": 1,
        "गड्ढ": 3, "गड्ढा": 1, "सड़क": 1.5, "टूटी सड़क": 2, "खड्ड": 3, "खड्डे": 1, "रस्ता": 1.5, "रस्त्या": 1.5,
        "gaddha": 3, "gadda": 3, "khadda": 3, "khadde": 3, "sadak": 1.5, "rasta": 1, "rastya": 1,
    },
    "GARBAGE": {
        "garbage": 3, "trash": 3, "rubbish": 3, "waste": 2, "litter": 3, "dustbin": 2.5, "dump": 2, "bin ": 1,
        "कूड़": 3, "कचर": 3, "गंदगी": 2, "कूड़ेदान": 2, "घाण": 1.5, "कचराकुंडी": 2,
        "kachra": 3, "kooda": 3, "gandagi": 2,
    },
    "WATER_LEAKAGE": {
        "water leak": 4, "leakage": 2.5, "leaking": 2.5, "pipe burst": 4, "burst pipe": 4, "pipeline": 2.5,
        "water pipe": 3, "water supply": 2, "tap": 1.5, "pipe": 1.5, "water main": 3,
        "पाइप": 2.5, "रिसाव": 3, "पानी का रिसाव": 2, "पानी बह": 2, "नल": 1.5, "पाईप": 2.5, "गळती": 3,
        "जलवाहिनी": 3, "पाणी वाया": 3, "पाणी": 1, "पानी": 1,
        "paani": 1, "pani": 1, "galti": 2, "leak": 2,
    },
    "STREETLIGHT": {
        "streetlight": 4, "street light": 4, "street lamp": 4, "lamp post": 3, "light pole": 3, "no light": 2.5,
        "dark": 1, "bulb": 2, "light": 1,
        "स्ट्रीट लाइट": 4, "स्ट्रीट लाईट": 4, "स्ट्रीटलाइट": 4, "बत्ती": 2.5, "अंधेरा": 2, "खंभ": 1.5,
        "पथदिवे": 4, "पथदिवा": 4, "दिवे": 2, "दिवा ": 2, "अंधार": 2, "खांब": 1.5, "लाइट": 1.5, "लाईट": 1.5,
        "andhera": 2, "andhar": 2, "batti": 2,
    },
    "DRAINAGE": {
        "drain": 3, "sewage": 4, "sewer": 4, "manhole": 3.5, "gutter": 3, "waterlog": 2.5, "clogged": 1.5,
        "नाल": 2.5, "सीवर": 4, "मैनहोल": 3.5, "गटर": 3, "ड्रेनेज": 4, "सांडपाणी": 4, "मॅनहोल": 3.5, "जलभराव": 2.5,
        "तुंब": 2, "naali": 3, "nali ": 2.5, "nala ": 2.5,
    },
    "INFRASTRUCTURE": {
        "bench": 3, "footpath": 2.5, "pavement": 2, "railing": 3, "bus stop": 3, "bus shelter": 3, "playground": 2.5,
        "footbridge": 3, "bridge": 2, "public toilet": 3, "sign board": 2, "signboard": 2, "park": 1.5, "wall": 1,
        "फुटपाथ": 2.5, "बेंच": 3, "रेलिंग": 3, "पुल": 1.5, "पूल": 1.5, "बस स्टॉप": 3, "बस थांब": 3, "पार्क": 1.5,
        "उद्यान": 2, "शौचालय": 3, "बाक ": 2,
    },
}

# Safety cues -> readable label.
SAFETY_TERMS = {
    "accident or injury": ["accident", "injur", "hurt", "fell", "fallen", "died", "death", "हादसा", "दुर्घटना", "घायल",
                           "चोट", "अपघात", "जखमी", "इजा", "मृत्यू", "apghat", "durghatna"],
    "electrical hazard": ["live wire", "exposed wire", "electric shock", "hanging wire", "sparking", "करंट", "नंगा तार",
                          "बिजली का तार", "विजेचा धक्का", "उघडी तार", "शॉक"],
    "open manhole": ["open manhole", "without cover", "missing cover", "खुला मैनहोल", "उघडे मॅनहोल", "ढक्कन नहीं", "झाकण नाही"],
    "children or patients at risk": ["school", "children", "hospital", "स्कूल", "बच्चे", "बच्चों", "अस्पताल", "शाळा", "मुले",
                                     "मुलां", "रुग्णालय"],
    "health risk": ["dengue", "malaria", "mosquito", "disease", "stink", "smell", "मच्छर", "बीमारी", "बदबू", "डास", "रोग",
                    "दुर्गंध", "डेंग्यू", "डेंगू"],
}

SEVERITY_TERMS = ["huge", "deep", "severe", "dangerous", "urgent", "emergency", "completely", "entire", "flood", "collapsed",
                  "बड़ा", "बड़े", "गहरा", "खतरनाक", "गंभीर", "तुरंत", "मोठा", "मोठे", "मोठ्या", "खोल", "धोकादायक", "तातडी", "बहुत", "खूप"]
MINOR_TERMS = ["small", "minor", "slight", "little", "छोटा", "मामूली", "थोड़ा", "लहान", "किरकोळ"]

MARATHI_MARKERS = {"आहे", "आहेत", "नाही", "मध्ये", "झाले", "झाला", "झाली", "आणि", "करा", "येथे", "खूप", "साचले", "पडले", "पडला",
                   "वर", "आमच्या", "होत", "कृपया", "मोठा", "मोठे"}
HINDI_MARKERS = {"है", "हैं", "नहीं", "में", "और", "का", "की", "के", "से", "पर", "यहाँ", "यहां", "रहा", "रही", "रहे", "गया", "हो", "हमारे", "बहुत"}
ROMAN_MARATHI = {"aahe", "ahe", "ahet", "nahi", "madhe", "zala", "zale", "ani", "khup", "ithe", "krupaya"}
ROMAN_HINDI = {"hai", "hain", "nahin", "mein", "aur", "bahut", "yahan", "raha", "rahi", "gaya", "kripya", "ka", "ki"}
