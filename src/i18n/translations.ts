import { LanguageCode } from '@/types';

export interface LanguageOption {
  code: LanguageCode;
  nativeName: string;
  englishName: string;
  sample: string;
}

export const LANGUAGES: LanguageOption[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', sample: 'Everything You Need for Your Event — Rent It Nearby' },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu', sample: 'మీ వేడుకకు కావలసినవన్నీ — సమీపంలోనే అద్దెకు పొందండి' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', sample: 'आपके कार्यक्रम के लिए सब कुछ — पास ही किराए पर लें' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil', sample: 'உங்கள் நிகழ்வுக்கு தேவையான அனைத்தும் — அருகிலேயே வாடகைக்கு' },
  { code: 'kn', nativeName: 'ಕನ್ನಡ', englishName: 'Kannada', sample: 'ನಿಮ್ಮ ಕಾರ್ಯಕ್ರಮಕ್ಕೆ ಬೇಕಾದುದೆಲ್ಲವೂ — ಹತ್ತಿರದಲ್ಲೇ ಬಾಡಿಗೆಗೆ ಪಡೆಯಿರಿ' },
  { code: 'es', nativeName: 'Español', englishName: 'Spanish', sample: 'Todo lo que necesitas para tu evento — Alquílalo cerca' },
];

type TranslationsMap = Record<string, Record<Exclude<LanguageCode, 'en'>, string>>;

export const PHRASES: TranslationsMap = {
  // Brand & Top Bar
  'RENTALS NEARBY': {
    te: 'సమీపంలో అద్దెలు',
    hi: 'पास ही किराए पर',
    ta: 'அருகில் வாடகை',
    kn: 'ಹತ್ತಿರದ ಬಾಡಿಗೆಗಳು',
    es: 'ALQUILERES CERCA',
  },
  'Quick Switch Role:': {
    te: 'పాత్రను మార్చండి:',
    hi: 'भूमिका बदलें:',
    ta: 'பாத்திரம் மாற்று:',
    kn: 'ಪಾತ್ರ ಬದಲಿಸಿ:',
    es: 'Cambiar rol:',
  },
  'Customer': { te: 'వినియోగదారు', hi: 'ग्राहक', ta: 'வாடிக்கையாளர்', kn: 'ಗ್ರಾಹಕ', es: 'Cliente' },
  'Shop Owner': { te: 'దుకాణ యజమాని', hi: 'दुकान मालिक', ta: 'கடை உரிமையாளர்', kn: 'ಅಂಗಡಿ ಮಾಲೀಕ', es: 'Vendedor' },
  'Admin': { te: 'అడ్మిన్', hi: 'एडमिन', ta: 'நிர்வாகி', kn: 'ನಿರ್ವಾಹಕ', es: 'Admin' },
  'Deliver to': { te: 'డెలివరీ స్థలం', hi: 'डिलीवरी स्थान', ta: 'டெலிவரி இடம்', kn: 'ತಲುಪಿಸುವ ಸ್ಥಳ', es: 'Entregar en' },
  'Search': { te: 'వెతకండి', hi: 'खोजें', ta: 'தேடு', kn: 'ಹುಡುಕಿ', es: 'Buscar' },
  'Search tents, chairs, utensils, decorations, sound systems...': {
    te: 'టెంట్లు, కుర్చీలు, పాత్రలు, అలంకరణలు, సౌండ్ సిస్టమ్స్ వెతకండి...',
    hi: 'टेंट, कुर्सियाँ, बर्तन, सजावट, साउंड सिस्टम खोजें...',
    ta: 'கூடாரங்கள், நாற்காலிகள், பாத்திரங்கள், அலங்காரம் தேடுங்கள்...',
    kn: 'ಟೆಂಟ್, ಕುರ್ಚಿ, ಪಾತ್ರೆ, ಅಲಂಕಾರ, ಸೌಂಡ್ ಸಿಸ್ಟಮ್ ಹುಡುಕಿ...',
    es: 'Busca carpas, sillas, utensilios, decoración, sonido...',
  },
  'What do you need for your event? (e.g., 300 chairs, wedding tent)': {
    te: 'మీ వేడుకకు ఏమి కావాలి? (ఉదా: 300 కుర్చీలు, పెళ్లి టెంట్)',
    hi: 'आपके कार्यक्रम के लिए क्या चाहिए? (जैसे 300 कुर्सियाँ, शादी का टेंट)',
    ta: 'உங்கள் நிகழ்வுக்கு என்ன தேவை? (எ.கா. 300 நாற்காலிகள், திருமண கூடாரம்)',
    kn: 'ನಿಮ್ಮ ಕಾರ್ಯಕ್ರಮಕ್ಕೆ ಏನು ಬೇಕು? (ಉದಾ: 300 ಕುರ್ಚಿ, ಮದುವೆ ಟೆಂಟ್)',
    es: '¿Qué necesitas para tu evento? (ej., 300 sillas, carpa)',
  },

  // Navigation
  'Home': { te: 'హోమ్', hi: 'होम', ta: 'முகப்பு', kn: 'ಮುಖಪುಟ', es: 'Inicio' },
  'Categories': { te: 'వర్గాలు', hi: 'श्रेणियाँ', ta: 'வகைகள்', kn: 'ವರ್ಗಗಳು', es: 'Categorías' },
  'Orders': { te: 'ఆర్డర్లు', hi: 'ऑर्डर', ta: 'ஆர்டர்கள்', kn: 'ಆರ್ಡರ್‌ಗಳು', es: 'Pedidos' },
  'Cart': { te: 'కార్ట్', hi: 'कार्ट', ta: 'வண்டி', kn: 'ಕಾರ್ಟ್', es: 'Carrito' },
  'Profile': { te: 'ప్రొఫైల్', hi: 'प्रोफ़ाइल', ta: 'சுயவிவரம்', kn: 'ಪ್ರೊಫೈಲ್', es: 'Perfil' },
  'Sign In': { te: 'సైన్ ఇన్', hi: 'साइन इन', ta: 'உள்நுழைக', kn: 'ಸೈನ್ ಇನ್', es: 'Iniciar sesión' },
  'Sign Out': { te: 'సైన్ అవుట్', hi: 'साइन आउट', ta: 'வெளியேறு', kn: 'ಸೈನ್ ಔಟ್', es: 'Cerrar sesión' },
  'Browse Shops & Items': { te: 'దుకాణాలు & వస్తువులు చూడండి', hi: 'दुकानें और सामान देखें', ta: 'கடைகள் & பொருட்கள்', kn: 'ಅಂಗಡಿಗಳು & ವಸ್ತುಗಳು', es: 'Explorar tiendas y artículos' },
  'Build My Event': { te: 'నా వేడుకను రూపొందించండి', hi: 'मेरा इवेंट बनाएं', ta: 'என் நிகழ்வை உருவாக்கு', kn: 'ನನ್ನ ಕಾರ್ಯಕ್ರಮ ರಚಿಸಿ', es: 'Crear mi evento' },
  'Build My Event Package': { te: 'నా వేడుక ప్యాకేజీని రూపొందించండి', hi: 'मेरा इवेंट पैकेज बनाएं', ta: 'என் நிகழ்வு தொகுப்பை உருவாக்கு', kn: 'ನನ್ನ ಕಾರ್ಯಕ್ರಮ ಪ್ಯಾಕೇಜ್ ರಚಿಸಿ', es: 'Crear paquete de evento' },
  'Calculator': { te: 'కాలిక్యులేటర్', hi: 'कैलकुलेटर', ta: 'கணக்கீட்டாளர்', kn: 'ಕ್ಯಾಲ್ಕುಲೇಟರ್', es: 'Calculadora' },
  'Rental Cost Calculator': { te: 'అద్దె ఖర్చు కాలిక్యులేటర్', hi: 'किराया लागत कैलकुलेटर', ta: 'வாடகை செலவு கணக்கீட்டாளர்', kn: 'ಬಾಡಿಗೆ ವೆಚ್ಚ ಕ್ಯಾಲ್ಕುಲೇಟರ್', es: 'Calculadora de alquiler' },
  'Cost Calculator': { te: 'ఖర్చు కాలిక్యులేటర్', hi: 'लागत कैलकुलेटर', ta: 'செலவு கணக்கீட்டாளர்', kn: 'ವೆಚ್ಚ ಕ್ಯಾಲ್ಕುಲೇಟರ್', es: 'Calculadora de costos' },
  'Track Orders': { te: 'ఆర్డర్లను ట్రాక్ చేయండి', hi: 'ऑर्डर ट्रैक करें', ta: 'ஆர்டர்களைக் கண்காணி', kn: 'ಆರ್ಡರ್ ಟ್ರ್ಯಾಕ್ ಮಾಡಿ', es: 'Rastrear pedidos' },
  'My Rental Orders': { te: 'నా అద్దె ఆర్డర్లు', hi: 'मेरे किराए के ऑर्डर', ta: 'என் வாடகை ஆர்டர்கள்', kn: 'ನನ್ನ ಬಾಡಿಗೆ ಆರ್ಡರ್‌ಗಳು', es: 'Mis pedidos' },
  'Saved Wishlist': { te: 'సేవ్ చేసిన విష్‌లిస్ట్', hi: 'सहेजी गई इच्छा-सूची', ta: 'சேமித்த விருப்பப்பட்டியல்', kn: 'ಉಳಿಸಿದ ಇಷ್ಟಪಟ್ಟಿ', es: 'Lista de deseos' },
  'Shop Chats': { te: 'దుకాణం చాట్‌లు', hi: 'दुकान चैट', ta: 'கடை உரையாடல்', kn: 'ಅಂಗಡಿ ಚಾಟ್', es: 'Chats con tiendas' },
  'Vendor Dashboard': { te: 'విక్రేత డ్యాష్‌బోర్డ్', hi: 'विक्रेता डैशबोर्ड', ta: 'விற்பனையாளர் டாஷ்போர்டு', kn: 'ಮಾರಾಟಗಾರ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್', es: 'Panel de vendedor' },
  'Vendor Hub': { te: 'విక్రేత హబ్', hi: 'विक्रेता हब', ta: 'விற்பனையாளர் மையம்', kn: 'ಮಾರಾಟಗಾರ ಕೇಂದ್ರ', es: 'Centro de vendedor' },
  'Register Your Shop': { te: 'మీ దుకాణాన్ని నమోదు చేయండి', hi: 'अपनी दुकान पंजीकृत करें', ta: 'உங்கள் கடையை பதிவு செய்க', kn: 'ನಿಮ್ಮ ಅಂಗಡಿ ನೋಂದಾಯಿಸಿ', es: 'Registrar tu tienda' },
  'Admin Console': { te: 'అడ్మిన్ కన్సోల్', hi: 'एडमिन कंसोल', ta: 'நிர்வாக கன்சோல்', kn: 'ನಿರ್ವಾಹಕ ಕನ್ಸೋಲ್', es: 'Consola Admin' },
  'Admin Panel': { te: 'అడ్మిన్ ప్యానెల్', hi: 'एडमिन पैनल', ta: 'நிர்வாக பலகை', kn: 'ನಿರ್ವಾಹಕ ಫಲಕ', es: 'Panel Admin' },
  'Settings & Language': { te: 'సెట్టింగ్స్ & భాష', hi: 'सेटिंग्स और भाषा', ta: 'அமைப்புகள் & மொழி', kn: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು & ಭಾಷೆ', es: 'Ajustes e idioma' },
  'Settings': { te: 'సెట్టింగ్స్', hi: 'सेटिंग्स', ta: 'அமைப்புகள்', kn: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು', es: 'Ajustes' },

  // Hero & Homepage
  'Everything You Need for Your Event —': {
    te: 'మీ వేడుకకు కావలసినవన్నీ —',
    hi: 'आपके कार्यक्रम के लिए सब कुछ —',
    ta: 'உங்கள் நிகழ்வுக்கு தேவையான அனைத்தும் —',
    kn: 'ನಿಮ್ಮ ಕಾರ್ಯಕ್ರಮಕ್ಕೆ ಬೇಕಾದುದೆಲ್ಲವೂ —',
    es: 'Todo lo que necesitas para tu evento —',
  },
  'Rent It Nearby': {
    te: 'సమీపంలోనే అద్దెకు పొందండి',
    hi: 'पास ही किराए पर लें',
    ta: 'அருகிலேயே வாடகைக்கு எடுங்கள்',
    kn: 'ಹತ್ತಿರದಲ್ಲೇ ಬಾಡಿಗೆಗೆ ಪಡೆಯಿರಿ',
    es: 'Alquílalo cerca',
  },
  'Compare nearby shamiana, tent, chair, catering utensil, sound, lighting & stage vendors. Check live date availability, customize dimensions, pay 40% advance & track delivery to return.': {
    te: 'సమీపంలోని షామియానా, టెంట్, కుర్చీ, క్యాటరింగ్ పాత్రలు, సౌండ్, లైటింగ్ & స్టేజ్ విక్రేతలను పోల్చండి. లైవ్ తేదీ అందుబాటును తనిఖీ చేయండి, కొలతలను ఎంచుకోండి, 40% అడ్వాన్స్ చెల్లించండి & డెలివరీ నుండి రిటర్న్ వరకు ట్రాక్ చేయండి.',
    hi: 'नज़दीकी शामियाना, टेंट, कुर्सी, कैटरिंग बर्तन, साउंड, लाइटिंग और स्टेज विक्रेताओं की तुलना करें। लाइव तारीख उपलब्धता देखें, माप चुनें, 40% एडवांस दें और डिलीवरी से वापसी तक ट्रैक करें।',
    ta: 'அருகிலுள்ள சாமியானா, கூடாரம், நாற்காலி, கேட்டரிங் பாத்திரம், ஒலி மற்றும் மேடை கடைகளை ஒப்பிடுங்கள். நேரடி தேதி இருப்பை சரிபார்த்து, 40% முன்பணம் செலுத்தி டெலிவரி முதல் திரும்பப் பெறுதல் வரை கண்காணிக்கவும்.',
    kn: 'ಹತ್ತಿರದ ಶಾಮಿಯಾನ, ಟೆಂಟ್, ಕುರ್ಚಿ, ಕೇಟರಿಂಗ್ ಪಾತ್ರೆ, ಸೌಂಡ್, ಲೈಟಿಂಗ್ ಮತ್ತು ಸ್ಟೇಜ್ ಅಂಗಡಿಗಳನ್ನು ಹೋಲಿಕೆ ಮಾಡಿ. ದಿನಾಂಕದ ಲಭ್ಯತೆ ಪರಿಶೀಲಿಸಿ, ಅಳತೆ ಆರಿಸಿ, 40% ಮುಂಗಡ ಪಾವತಿಸಿ.',
    es: 'Compara tiendas cercanas de carpas, sillas, utensilios, sonido, iluminación y escenarios. Verifica disponibilidad en vivo, personaliza medidas y paga 40% de adelanto.',
  },
  'Find Rental Items': { te: 'అద్దె వస్తువులు వెతకండి', hi: 'किराए के सामान खोजें', ta: 'வாடகை பொருட்களைக் கண்டறி', kn: 'ಬಾಡಿಗೆ ವಸ್ತುಗಳನ್ನು ಹುಡುಕಿ', es: 'Buscar artículos' },
  'List Your Rental Shop →': { te: 'మీ అద్దె దుకాణాన్ని చేర్చండి →', hi: 'अपनी किराया दुकान जोड़ें →', ta: 'உங்கள் வாடகை கடையை இணைக்கவும் →', kn: 'ನಿಮ್ಮ ಬಾಡಿಗೆ ಅಂಗಡಿ ಸೇರಿಸಿ →', es: 'Registra tu tienda →' },
  'Verified Local Shops': { te: 'ధృవీకరించబడిన స్థానిక దుకాణాలు', hi: 'सत्यापित स्थानीय दुकानें', ta: 'சரிபார்க்கப்பட்ட உள்ளூர் கடைகள்', kn: 'ಪರಿಶೀಲಿಸಿದ ಸ್ಥಳೀಯ ಅಂಗಡಿಗಳು', es: 'Tiendas locales verificadas' },
  'No Overbooking Lock': { te: 'ఓవర్‌బుకింగ్ లేని లాక్', hi: 'ओवरबुकिंग रोकथाम लॉक', ta: 'மிகை முன்பதிவு தடுப்பு', kn: 'ಓವರ್‌ಬುಕಿಂಗ್ ತಡೆ ಲಾಕ್', es: 'Sin sobreventa garantizada' },
  'Live Delivery & Return': { te: 'లైవ్ డెలివరీ & రిటర్న్', hi: 'लाइव डिलीवरी और वापसी', ta: 'நேரடி டெலிவரி & திரும்பல்', kn: 'ಲೈವ್ ಡೆಲಿವರಿ & ರಿಟರ್ನ್', es: 'Entrega y devolución en vivo' },
  'Event Offers': { te: 'ఈవెంట్ ఆఫర్లు', hi: 'इवेंट ऑफ़र', ta: 'நிகழ்வு சலுகைகள்', kn: 'ಕಾರ್ಯಕ್ರಮದ ಆಫರ್‌ಗಳು', es: 'Ofertas de eventos' },
  'Browse by Category': { te: 'వర్గం వారీగా చూడండి', hi: 'श्रेणी के अनुसार देखें', ta: 'வகை வாரியாகப் பார்', kn: 'ವರ್ಗದ ಪ್ರಕಾರ ಹುಡುಕಿ', es: 'Explorar por categoría' },
  'Everything from German hangars & chairs to catering vessels & silent generators': {
    te: 'జర్మన్ హ్యాంగర్లు & కుర్చీల నుండి క్యాటరింగ్ పాత్రలు & సైలెంట్ జనరేటర్ల వరకు అన్నీ',
    hi: 'जर्मन हैंगर और कुर्सियों से लेकर कैटरिंग बर्तन और साइलेंट जनरेटर तक सब कुछ',
    ta: 'ஜெர்மன் ஹேங்கர்கள் & நாற்காலிகள் முதல் கேட்டரிங் பாத்திரங்கள் & ஜெனரேட்டர்கள் வரை அனைத்தும்',
    kn: 'ಜರ್ಮನ್ ಹ್ಯಾಂಗರ್ ಮತ್ತು ಕುರ್ಚಿಗಳಿಂದ ಕೇಟರಿಂಗ್ ಪಾತ್ರೆ ಮತ್ತು ಸೈಲೆಂಟ್ ಜನರೇಟರ್‌ಗಳವರೆಗೆ ಎಲ್ಲವೂ',
    es: 'Desde carpas alemanas y sillas hasta utensilios de catering y generadores',
  },
  'View All': { te: 'అన్నీ చూడండి', hi: 'सभी देखें', ta: 'அனைத்தையும் பார்', kn: 'ಎಲ್ಲವನ್ನೂ ನೋಡಿ', es: 'Ver todo' },
  'Rental Shops Near You': { te: 'మీ సమీపంలోని అద్దె దుకాణాలు', hi: 'आपके पास किराया दुकानें', ta: 'உங்கள் அருகிலுள்ள வாடகை கடைகள்', kn: 'ನಿಮ್ಮ ಹತ್ತಿರದ ಬಾಡಿಗೆ ಅಂಗಡಿಗಳು', es: 'Tiendas de alquiler cercanas' },
  'All Shops': { te: 'అన్ని దుకాణాలు', hi: 'सभी दुकानें', ta: 'அனைத்து கடைகள்', kn: 'ಎಲ್ಲಾ ಅಂಗಡಿಗಳು', es: 'Todas las tiendas' },
  'Smart Event Packages': { te: 'స్మార్ట్ ఈవెంట్ ప్యాకేజీలు', hi: 'स्मार्ट इवेंट पैकेज', ta: 'ஸ்மார்ட் நிகழ்வு தொகுப்புகள்', kn: 'ಸ್ಮಾರ್ಟ್ ಕಾರ್ಯಕ್ರಮ ಪ್ಯಾಕೇಜ್‌ಗಳು', es: 'Paquetes inteligentes' },
  'Popular Event Packages — Customize & Book in One Click': {
    te: 'ప్రముఖ ఈవెంట్ ప్యాకేజీలు — ఒకే క్లిక్‌లో మార్చుకోండి & బుక్ చేయండి',
    hi: 'लोकप्रिय इवेंट पैकेज — एक क्लिक में बदलें और बुक करें',
    ta: 'பிரபல நிகழ்வு தொகுப்புகள் — ஒரே கிளிக்கில் மாற்றி முன்பதிவு செய்க',
    kn: 'ಜನಪ್ರಿಯ ಕಾರ್ಯಕ್ರಮ ಪ್ಯಾಕೇಜ್‌ಗಳು — ಒಂದೇ ಕ್ಲಿಕ್‌ನಲ್ಲಿ ಬುಕ್ ಮಾಡಿ',
    es: 'Paquetes populares — Personaliza y reserva en un clic',
  },
  'Open Build My Event': { te: 'బిల్డ్ మై ఈవెంట్ తెరవండి', hi: 'बिल्ड माई इवेंट खोलें', ta: 'நிகழ்வு உருவாக்கியைத் திற', kn: 'ನನ್ನ ಕಾರ್ಯಕ್ರಮ ರಚಿಸಿ ತೆರೆಯಿರಿ', es: 'Abrir creador de eventos' },
  'Trending Rentals': { te: 'ట్రెండింగ్ అద్దె వస్తువులు', hi: 'ट्रेंडिंग रेंटल्स', ta: 'பிரபல வாடகை பொருட்கள்', kn: 'ಟ್ರೆಂಡಿಂಗ್ ಬಾಡಿಗೆಗಳು', es: 'Alquileres en tendencia' },
  'Most booked equipment for weddings, functions & corporate events': {
    te: 'వివాహాలు, వేడుకలు & కార్పొరేట్ ఈవెంట్ల కోసం ఎక్కువగా బుక్ చేసే సామగ్రి',
    hi: 'शादियों, समारोहों और कॉर्पोरेट इवेंट्स के लिए सबसे ज्यादा बुक किए गए सामान',
    ta: 'திருமணங்கள், விழாக்கள் & கார்ப்பரேட் நிகழ்வுகளுக்கு அதிகம் முன்பதிவு செய்யப்பட்டவை',
    kn: 'ಮದುವೆ, ಸಮಾರಂಭ ಮತ್ತು ಕಾರ್ಪೊರೇಟ್ ಕಾರ್ಯಕ್ರಮಗಳಿಗೆ ಹೆಚ್ಚು ಬುಕ್ ಮಾಡಿದ ವಸ್ತುಗಳು',
    es: 'Equipos más reservados para bodas, celebraciones y eventos corporativos',
  },
  'Explore More': { te: 'మరిన్ని చూడండి', hi: 'और देखें', ta: 'மேலும் காண்க', kn: 'ಇನ್ನಷ್ಟು ನೋಡಿ', es: 'Explorar más' },
  'Best Rated Shops': { te: 'అత్యుత్తమ రేటింగ్ గల దుకాణాలు', hi: 'सर्वश्रेष्ठ रेटेड दुकानें', ta: 'சிறந்த மதிப்பீடு பெற்ற கடைகள்', kn: 'ಉತ್ತಮ ರೇಟಿಂಗ್ ಅಂಗಡಿಗಳು', es: 'Tiendas mejor valoradas' },
  'Top-reviewed event suppliers with verified rental ratings': {
    te: 'ధృవీకరించబడిన అద్దె రేటింగ్‌లతో ఉత్తమ రివ్యూలు పొందిన సరఫరాదారులు',
    hi: 'सत्यापित किराया रेटिंग वाले शीर्ष-समीक्षित इवेंट आपूर्तिकर्ता',
    ta: 'சரிபார்க்கப்பட்ட மதிப்பீடுகளுடன் கூடிய சிறந்த நிகழ்வு சப்ளையர்கள்',
    kn: 'ಪರಿಶೀಲಿಸಿದ ರೇಟಿಂಗ್ ಹೊಂದಿರುವ ಅತ್ಯುತ್ತಮ ಸರಬರಾಜುದಾರರು',
    es: 'Proveedores mejor valorados con reseñas verificadas',
  },
  'Recently Added Equipment': { te: 'కొత్తగా చేర్చిన సామగ్రి', hi: 'हाल ही में जोड़े गए सामान', ta: 'சமீபத்தில் சேர்க்கப்பட்ட பொருட்கள்', kn: 'ಇತ್ತೀಚೆಗೆ ಸೇರಿಸಿದ ವಸ್ತುಗಳು', es: 'Equipos añadidos recientemente' },
  'Freshly stocked items ready for your dates': {
    te: 'మీ తేదీలకు సిద్ధంగా ఉన్న తాజా వస్తువులు',
    hi: 'आपकी तारीखों के लिए तैयार नया स्टॉक',
    ta: 'உங்கள் தேதிகளுக்கு தயாராக உள்ள புதிய பொருட்கள்',
    kn: 'ನಿಮ್ಮ ದಿನಾಂಕಗಳಿಗೆ ಸಿದ್ಧವಿರುವ ಹೊಸ ಸ್ಟಾಕ್',
    es: 'Artículos recién añadidos listos para tus fechas',
  },

  // 18 Categories
  'Tents & Shamiana': { te: 'టెంట్లు & షామియానా', hi: 'टेंट और शामियाना', ta: 'கூடாரங்கள் & சாமியானா', kn: 'ಟೆಂಟ್ ಮತ್ತು ಶಾಮಿಯಾನ', es: 'Carpas y Shamiana' },
  'Chairs': { te: 'కుర్చీలు', hi: 'कुर्सियाँ', ta: 'நாற்காலிகள்', kn: 'ಕುರ್ಚಿಗಳು', es: 'Sillas' },
  'Tables': { te: 'టేబుళ్లు', hi: 'मेज़ें', ta: 'மேசைகள்', kn: 'ಮೇಜುಗಳು', es: 'Mesas' },
  'Utensils': { te: 'పాత్రలు', hi: 'बर्तन', ta: 'பாத்திரங்கள்', kn: 'ಪಾತ್ರೆಗಳು', es: 'Utensilios' },
  'Cooking Equipment': { te: 'వంట సామగ్రి', hi: 'खाना पकाने के उपकरण', ta: 'சமையல் உபகரணங்கள்', kn: 'ಅಡುಗೆ ಉಪಕರಣಗಳು', es: 'Equipo de cocina' },
  'Lighting': { te: 'లైటింగ్', hi: 'लाइटिंग', ta: 'விளக்குகள்', kn: 'ಲೈಟಿಂಗ್', es: 'Iluminación' },
  'Sound Systems': { te: 'సౌండ్ సిస్టమ్స్', hi: 'साउंड सिस्टम', ta: 'ஒலி அமைப்புகள்', kn: 'ಸೌಂಡ್ ಸಿಸ್ಟಮ್', es: 'Sistemas de sonido' },
  'Decorations': { te: 'అలంకరణలు', hi: 'सजावट', ta: 'அலங்காரங்கள்', kn: 'ಅಲಂಕಾರಗಳು', es: 'Decoraciones' },
  'Flowers & Wedding Decor': { te: 'పూలు & పెళ్లి అలంకరణ', hi: 'फूल और शादी सजावट', ta: 'பூக்கள் & திருமண அலங்காரம்', kn: 'ಹೂವು ಮತ್ತು ಮದುವೆ ಅಲಂಕಾರ', es: 'Flores y decoración nupcial' },
  'Stage Equipment': { te: 'స్టేజ్ సామగ్రి', hi: 'स्टेज उपकरण', ta: 'மேடை உபகரணங்கள்', kn: 'ಸ್ಟೇಜ್ ಉಪಕರಣಗಳು', es: 'Equipo de escenario' },
  'Carpets & Mats': { te: 'కార్పెట్లు & మ్యాట్లు', hi: 'कालीन और चटाई', ta: 'கம்பளம் & பாய்கள்', kn: 'ಕಾರ್ಪೆಟ್ ಮತ್ತು ಚಾಪೆಗಳು', es: 'Alfombras y tapetes' },
  'Coolers & Fans': { te: 'కూలర్లు & ఫ్యాన్లు', hi: 'कूलर और पंखे', ta: 'கூலர்கள் & மின்விசிறிகள்', kn: 'ಕೂಲರ್ ಮತ್ತು ಫ್ಯಾನ್‌ಗಳು', es: 'Enfriadores y ventiladores' },
  'Generators': { te: 'జనరేటర్లు', hi: 'जनरेटर', ta: 'ஜெனரேட்டர்கள்', kn: 'ಜನರೇಟರ್‌ಗಳು', es: 'Generadores' },
  'Dining Equipment': { te: 'భోజన సామగ్రి', hi: 'डाइनिंग उपकरण', ta: 'உணவு உபகரணங்கள்', kn: 'ಊಟದ ಉಪಕರಣಗಳು', es: 'Equipo de comedor' },
  'Event Furniture': { te: 'ఈవెంట్ ఫర్నిచర్', hi: 'इवेंट फर्नीचर', ta: 'நிகழ்வு தளபாடங்கள்', kn: 'ಕಾರ್ಯಕ್ರಮ ಪೀಠೋಪಕರಣ', es: 'Mobiliario para eventos' },
  'Catering Counters': { te: 'క్యాటరింగ్ కౌంటర్లు', hi: 'कैटरिंग काउंटर', ta: 'கேட்டரிங் கவுண்டர்கள்', kn: 'ಕೇಟರಿಂಗ್ ಕೌಂಟರ್‌ಗಳು', es: 'Mostradores de catering' },
  'Photo Booth & LED Walls': { te: 'ఫోటో బూత్ & LED వాల్స్', hi: 'फोटो बूथ और LED वॉल', ta: 'போட்டோ பூத் & LED திரை', kn: 'ಫೋಟೋ ಬೂತ್ & LED ವಾಲ್', es: 'Cabina de fotos y pantallas LED' },
  'Other Rentals': { te: 'ఇతర అద్దెలు', hi: 'अन्य किराया', ta: 'பிற வாடகைகள்', kn: 'ಇತರ ಬಾಡಿಗೆಗಳು', es: 'Otros alquileres' },

  // Product Card & Actions
  'TRENDING': { te: 'ట్రెండింగ్', hi: 'ट्रेंडिंग', ta: 'பிரபலம்', kn: 'ಟ್ರೆಂಡಿಂಗ್', es: 'TENDENCIA' },
  'Booked Out': { te: 'పూర్తిగా బుక్ అయింది', hi: 'बुक हो चुका', ta: 'முன்பதிவு முடிந்தது', kn: 'ಬುಕ್ ಆಗಿದೆ', es: 'Agotado' },
  'Select Dates': { te: 'తేదీలు ఎంచుకోండి', hi: 'तारीख चुनें', ta: 'தேதி தேர்வு', kn: 'ದಿನಾಂಕ ಆರಿಸಿ', es: 'Elegir fechas' },
  'TOP PARTNER': { te: 'టాప్ పార్ట్‌నర్', hi: 'शीर्ष भागीदार', ta: 'சிறந்த கூட்டாளர்', kn: 'ಪ್ರಮುಖ ಪಾಲುದಾರ', es: 'SOCIO TOP' },

  // Explore & Filters
  'Rental Items': { te: 'అద్దె వస్తువులు', hi: 'किराए के सामान', ta: 'வாடகை பொருட்கள்', kn: 'ಬಾಡಿಗೆ ವಸ್ತುಗಳು', es: 'Artículos en alquiler' },
  'Nearby Shops': { te: 'సమీప దుకాణాలు', hi: 'पास की दुकानें', ta: 'அருகிலுள்ள கடைகள்', kn: 'ಹತ್ತಿರದ ಅಂಗಡಿಗಳು', es: 'Tiendas cercanas' },
  'Filters': { te: 'ఫిల్టర్లు', hi: 'फ़िल्टर', ta: 'வடிகட்டிகள்', kn: 'ಫಿಲ್ಟರ್‌ಗಳು', es: 'Filtros' },
  'Reset All': { te: 'అన్నీ రీసెట్ చేయండి', hi: 'सभी रीसेट करें', ta: 'அனைத்தையும் மீட்டமை', kn: 'ಎಲ್ಲಾ ಮರುಹೊಂದಿಸಿ', es: 'Restablecer' },
  'Check Availability for Dates': { te: 'తేదీల వారీగా అందుబాటు తనిఖీ చేయండి', hi: 'तारीखों के लिए उपलब्धता जांचें', ta: 'தேதிகளுக்கான இருப்பைச் சரிபார்', kn: 'ದಿನಾಂಕಗಳ ಲಭ್ಯತೆ ಪರಿಶೀಲಿಸಿ', es: 'Verificar disponibilidad' },
  'Category': { te: 'వర్గం', hi: 'श्रेणी', ta: 'வகை', kn: 'ವರ್ಗ', es: 'Categoría' },
  'All Categories': { te: 'అన్ని వర్గాలు', hi: 'सभी श्रेणियाँ', ta: 'அனைத்து வகைகள்', kn: 'ಎಲ್ಲಾ ವರ್ಗಗಳು', es: 'Todas las categorías' },
  'Price Range (₹)': { te: 'ధర పరిధి (₹)', hi: 'मूल्य सीमा (₹)', ta: 'விலை வரம்பு (₹)', kn: 'ಬೆಲೆ ವ್ಯಾಪ್ತಿ (₹)', es: 'Rango de precio (₹)' },
  'Minimum Available Qty': { te: 'కనీస అందుబాటు పరిమాణం', hi: 'न्यूनतम उपलब्ध मात्रा', ta: 'குறைந்தபட்ச இருப்பு அளவு', kn: 'ಕನಿಷ್ಠ ಲಭ್ಯವಿರುವ ಪ್ರಮಾಣ', es: 'Cantidad mínima disponible' },
  'Max Distance': { te: 'గరిష్ట దూరం', hi: 'अधिकतम दूरी', ta: 'அதிகபட்ச தூரம்', kn: 'ಗರಿಷ್ಠ ದೂರ', es: 'Distancia máxima' },
  'Minimum Rating': { te: 'కనీస రేటింగ్', hi: 'न्यूनतम रेटिंग', ta: 'குறைந்தபட்ச மதிப்பீடு', kn: 'ಕನಿಷ್ಠ ರೇಟಿಂಗ್', es: 'Calificación mínima' },
  'Doorstep Delivery Available Only': { te: 'డోర్‌స్టెప్ డెలివరీ ఉన్నవి మాత్రమే', hi: 'केवल होम डिलीवरी उपलब्ध', ta: 'வீட்டு டெலிவரி உள்ளவை மட்டும்', kn: 'ಮನೆ ಬಾಗಿಲಿಗೆ ಡೆಲಿವರಿ ಮಾತ್ರ', es: 'Solo con entrega a domicilio' },

  // Product Details & Cart & Checkout
  'Add to Cart': { te: 'కార్ట్‌లో వేయండి', hi: 'कार्ट में जोड़ें', ta: 'வண்டியில் சேர்', kn: 'ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಿ', es: 'Añadir al carrito' },
  'Rent Now & Pay Advance': { te: 'ఇప్పుడే అద్దెకు తీసుకోండి & అడ్వాన్స్ చెల్లించండి', hi: 'अभी किराए पर लें और एडवांस दें', ta: 'இப்போது வாடகைக்கு எடுத்து முன்பணம் செலுத்து', kn: 'ಈಗಲೇ ಬಾಡಿಗೆ ಪಡೆಯಿರಿ & ಮುಂಗಡ ಪಾವತಿಸಿ', es: 'Alquilar ahora y pagar adelanto' },
  'Monthly Stock Calendar': { te: 'నెలవారీ స్టాక్ క్యాలెండర్', hi: 'मासिक स्टॉक कैलेंडर', ta: 'மாதாந்திர இருப்பு நாட்காட்டி', kn: 'ಮಾಸಿಕ ಸ್ಟಾಕ್ ಕ್ಯಾಲೆಂಡರ್', es: 'Calendario mensual de stock' },
  '1. Select Event, Delivery & Pickup Dates': { te: '1. వేడుక, డెలివరీ & పికప్ తేదీలను ఎంచుకోండి', hi: '1. कार्यक्रम, डिलीवरी और पिकअप तिथियां चुनें', ta: '1. நிகழ்வு, டெலிவரி & பிக்கப் தேதிகளைத் தேர்ந்தெடுக்கவும்', kn: '1. ಕಾರ್ಯಕ್ರಮ, ಡೆಲಿವರಿ & ಪಿಕಪ್ ದಿನಾಂಕ ಆರಿಸಿ', es: '1. Selecciona fechas del evento, entrega y recogida' },
  '2. Quantity & Measurements': { te: '2. పరిమాణం & కొలతలు', hi: '2. मात्रा और माप', ta: '2. அளவு & பரிமாணங்கள்', kn: '2. ಪ್ರಮಾಣ & ಅಳತೆಗಳು', es: '2. Cantidad y medidas' },
  'Dynamic Rental Estimate': { te: 'డైనమిక్ అద్దె అంచనా', hi: 'डायनामिक किराया अनुमान', ta: 'உடனடி வாடகை மதிப்பீடு', kn: 'ಬಾಡಿಗೆ ಅಂದಾಜು ವೆಚ್ಚ', es: 'Estimación dinámica de alquiler' },
  'Proceed to Checkout': { te: 'చెకౌట్‌కు వెళ్లండి', hi: 'चेकआउट पर जाएं', ta: 'பணம் செலுத்தச் செல்', kn: 'ಚೆಕೌಟ್‌ಗೆ ಮುಂದುವರಿಯಿರಿ', es: 'Ir a pagar' },
  'Complete Price Breakdown': { te: 'పూర్తి ధర వివరాలు', hi: 'पूरा मूल्य विवरण', ta: 'முழு விலை விவரம்', kn: 'ಸಂಪೂರ್ಣ ಬೆಲೆ ವಿವರ', es: 'Desglose completo de precios' },
  'Item Rental Charges': { te: 'వస్తువుల అద్దె ఛార్జీలు', hi: 'सामान किराया शुल्क', ta: 'பொருள் வாடகைக் கட்டணம்', kn: 'ವಸ್ತುಗಳ ಬಾಡಿಗೆ ಶುಲ್ಕ', es: 'Cargos de alquiler' },
  'Refundable Security Deposit': { te: 'వాపసు పొందే సెక్యూరిటీ డిపాజిట్', hi: 'वापसी योग्य सुरक्षा जमा', ta: 'திரும்பப் பெறும் பாதுகாப்பு வைப்பு', kn: 'ಮರುಪಾವತಿಸುವ ಭದ್ರತಾ ಠೇವಣಿ', es: 'Depósito de seguridad reembolsable' },
  'Advance Payment Required Now': { te: 'ఇప్పుడు చెల్లించాల్సిన అడ్వాన్స్', hi: 'अभी आवश्यक अग्रिम भुगतान', ta: 'இப்போது செலுத்த வேண்டிய முன்பணம்', kn: 'ಈಗ ಪಾವತಿಸಬೇಕಾದ ಮುಂಗಡ', es: 'Adelanto requerido ahora' },
  'Your rental order has been confirmed!': { te: 'మీ అద్దె ఆర్డర్ నిర్ధారించబడింది!', hi: 'आपका किराया ऑर्डर कन्फर्म हो गया है!', ta: 'உங்கள் வாடகை ஆர்டர் உறுதிசெய்யப்பட்டது!', kn: 'ನಿಮ್ಮ ಬಾಡಿಗೆ ಆರ್ಡರ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ!', es: '¡Tu pedido de alquiler ha sido confirmado!' },

  // 9-step Order Statuses
  'Order Placed': { te: 'ఆర్డర్ చేయబడింది', hi: 'ऑर्डर दिया गया', ta: 'ஆர்டர் செய்யப்பட்டது', kn: 'ಆರ್ಡರ್ ಮಾಡಲಾಗಿದೆ', es: 'Pedido realizado' },
  'Shop Accepted': { te: 'దుకాణం ఆమోదించింది', hi: 'दुकान ने स्वीकार किया', ta: 'கடை ஏற்றுக்கொண்டது', kn: 'ಅಂಗಡಿ ಒಪ್ಪಿಕೊಂಡಿದೆ', es: 'Tienda aceptó' },
  'Items Being Prepared': { te: 'వస్తువులు సిద్ధమవుతున్నాయి', hi: 'सामान तैयार हो रहा है', ta: 'பொருட்கள் தயாராகின்றன', kn: 'ವಸ್ತುಗಳು ಸಿದ್ಧವಾಗುತ್ತಿವೆ', es: 'Preparando artículos' },
  'Out for Delivery': { te: 'డెలివరీకి బయలుదేరింది', hi: 'डिलीवरी के लिए निकला', ta: 'டெலிவரிக்குப் புறப்பட்டது', kn: 'ಡೆಲಿವರಿಗೆ ಹೊರಟಿದೆ', es: 'En camino' },
  'Delivered': { te: 'డెలివరీ అయింది', hi: 'डिलीवर हो गया', ta: 'டெலிவரி செய்யப்பட்டது', kn: 'ತಲುಪಿಸಲಾಗಿದೆ', es: 'Entregado' },
  'Event Completed': { te: 'వేడుక పూర్తయింది', hi: 'कार्यक्रम समाप्त हुआ', ta: 'நிகழ்வு முடிந்தது', kn: 'ಕಾರ್ಯಕ್ರಮ ಮುಗಿದಿದೆ', es: 'Evento completado' },
  'Pickup Scheduled': { te: 'పికప్ షెడ్యూల్ అయింది', hi: 'पिकअप निर्धारित', ta: 'பிக்கப் திட்டமிடப்பட்டது', kn: 'ಪಿಕಪ್ ನಿಗದಿಯಾಗಿದೆ', es: 'Recogida programada' },
  'Items Returned': { te: 'వస్తువులు తిరిగి వచ్చాయి', hi: 'सामान वापस आ गया', ta: 'பொருட்கள் திரும்பின', kn: 'ವಸ್ತುಗಳು ಮರಳಿವೆ', es: 'Artículos devueltos' },
  'Order Completed': { te: 'ఆర్డర్ పూర్తయింది', hi: 'ऑर्डर पूर्ण हुआ', ta: 'ஆர்டர் முடிந்தது', kn: 'ಆರ್ಡರ್ ಪೂರ್ಣಗೊಂಡಿದೆ', es: 'Pedido completado' },
  'Cancelled': { te: 'రద్దు చేయబడింది', hi: 'रद्द किया गया', ta: 'ரத்து செய்யப்பட்டது', kn: 'ರದ್ದುಗೊಂಡಿದೆ', es: 'Cancelado' },
  'Rejected': { te: 'తిరస్కరించబడింది', hi: 'अस्वीकृत', ta: 'நிராகரிக்கப்பட்டது', kn: 'ತಿರಸ್ಕರಿಸಲಾಗಿದೆ', es: 'Rechazado' },

  // Shop Profile Tabs
  'Overview': { te: 'అవలోకనం', hi: 'सारांश', ta: 'கண்ணோட்டம்', kn: 'ಅವಲೋಕನ', es: 'Resumen' },
  'Products': { te: 'ఉత్పత్తులు', hi: 'उत्पाद', ta: 'பொருட்கள்', kn: 'ಉತ್ಪನ್ನಗಳು', es: 'Productos' },
  'Reviews': { te: 'సమీక్షలు', hi: 'समीक्षाएं', ta: 'மதிப்புரைகள்', kn: 'ವಿಮರ್ಶೆಗಳು', es: 'Reseñas' },
  'About Shop': { te: 'దుకాణం గురించి', hi: 'दुकान के बारे में', ta: 'கடை பற்றி', kn: 'ಅಂಗಡಿ ಬಗ್ಗೆ', es: 'Sobre la tienda' },
  'Chat with Shop': { te: 'దుకాణంతో చాట్ చేయండి', hi: 'दुकान से चैट करें', ta: 'கடையுடன் உரையாடு', kn: 'ಅಂಗಡಿಯೊಂದಿಗೆ ಚಾಟ್ ಮಾಡಿ', es: 'Chatear con tienda' },

  // Vendor & Admin Dashboards
  'Dashboard': { te: 'డ్యాష్‌బోర్డ్', hi: 'डैशबोर्ड', ta: 'டாஷ்போர்டு', kn: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್', es: 'Panel' },
  'Inventory': { te: 'ఇన్వెంటరీ', hi: 'इन्वेंट्री', ta: 'சரக்கு', kn: 'ದಾಸ್ತಾನು', es: 'Inventario' },
  'Calendar': { te: 'క్యాలెండర్', hi: 'कैलेंडर', ta: 'நாட்காட்டி', kn: 'ಕ್ಯಾಲೆಂಡರ್', es: 'Calendario' },
  'Customers': { te: 'వినియోగదారులు', hi: 'ग्राहक', ta: 'வாடிக்கையாளர்கள்', kn: 'ಗ್ರಾಹಕರು', es: 'Clientes' },
  'Payments': { te: 'చెల్లింపులు', hi: 'भुगतान', ta: 'கட்டணங்கள்', kn: 'ಪಾವತಿಗಳು', es: 'Pagos' },
  'Customer Chat': { te: 'కస్టమర్ చాట్', hi: 'ग्राहक चैट', ta: 'வாடிக்கையாளர் உரையாடல்', kn: 'ಗ್ರಾಹಕ ಚಾಟ್', es: 'Chat clientes' },
  'Shop Profile': { te: 'దుకాణ ప్రొఫైల్', hi: 'दुकान प्रोफ़ाइल', ta: 'கடை சுயவிவரம்', kn: 'ಅಂಗಡಿ ಪ್ರೊಫೈಲ್', es: 'Perfil tienda' },
  'Total Orders': { te: 'మొత్తం ఆర్డర్లు', hi: 'कुल ऑर्डर', ta: 'மொத்த ஆர்டர்கள்', kn: 'ಒಟ್ಟು ಆರ್ಡರ್‌ಗಳು', es: 'Pedidos totales' },
  'Pending Acceptance': { te: 'ఆమోదం పెండింగ్', hi: 'स्वीकृति लंबित', ta: 'நிலுவையில் உள்ளவை', kn: 'ಬಾಕಿ ಇರುವ ಒಪ್ಪಿಗೆ', es: 'Pendientes' },
  'Active Rentals': { te: 'ప్రస్తుత అద్దెలు', hi: 'सक्रिय किराए', ta: 'செயலில் உள்ள வாடகை', kn: 'ಸಕ್ರಿಯ ಬಾಡಿಗೆಗಳು', es: 'Alquileres activos' },
  'Completed Orders': { te: 'పూర్తయిన ఆర్డర్లు', hi: 'पूर्ण ऑर्डर', ta: 'முடிந்த ஆர்டர்கள்', kn: 'ಪೂರ್ಣಗೊಂಡ ಆರ್ಡರ್‌ಗಳು', es: 'Completados' },
  'Total Earnings': { te: 'మొత్తం ఆదాయం', hi: 'कुल कमाई', ta: 'மொத்த வருமானம்', kn: 'ಒಟ್ಟು ಆದಾಯ', es: 'Ingresos totales' },
  "This Month's Earnings": { te: 'ఈ నెల ఆదాయం', hi: 'इस महीने की कमाई', ta: 'இந்த மாத வருமானம்', kn: 'ಈ ತಿಂಗಳ ಆದಾಯ', es: 'Ingresos del mes' },
  'Available Items': { te: 'అందుబాటులో ఉన్నవి', hi: 'उपलब्ध सामान', ta: 'கிடைக்கும் பொருட்கள்', kn: 'ಲಭ್ಯವಿರುವ ವಸ್ತುಗಳು', es: 'Disponibles' },
  'Low Stock Alerts': { te: 'తక్కువ స్టాక్ హెచ్చరికలు', hi: 'कम स्टॉक अलर्ट', ta: 'குறைந்த சரக்கு எச்சரிக்கை', kn: 'ಕಡಿಮೆ ಸ್ಟಾಕ್ ಎಚ್ಚರಿಕೆ', es: 'Stock bajo' },
  'Platform Admin Dashboard': { te: 'ప్లాట్‌ఫారమ్ అడ్మిన్ డ్యాష్‌బోర్డ్', hi: 'प्लेटफ़ॉर्म एडमिन डैशबोर्ड', ta: 'தள நிர்வாக டாஷ்போர்டு', kn: 'ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ಅಡ್ಮಿನ್ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್', es: 'Panel de administración' },
  'Analytics & KPIs': { te: 'విశ్లేషణ & KPIలు', hi: 'विश्लेषण और KPI', ta: 'பகுப்பாய்வு & KPI', kn: 'ವಿಶ್ಲೇಷಣೆ & KPI', es: 'Analítica y KPIs' },
  'Audit Logs': { te: 'ఆడిట్ లాగ్‌లు', hi: 'ऑडिट लॉग', ta: 'தணிக்கை பதிவுகள்', kn: 'ಆಡಿಟ್ ಲಾಗ್‌ಗಳು', es: 'Registros' },

  // Settings page
  'App Settings & Preferences': { te: 'యాప్ సెట్టింగ్స్ & ప్రాధాన్యతలు', hi: 'ऐप सेटिंग्स और प्राथमिकताएं', ta: 'செயலி அமைப்புகள் & விருப்பங்கள்', kn: 'ಆ್ಯಪ್ ಸೆಟ್ಟಿಂಗ್‌ಗಳು ಮತ್ತು ಆದ್ಯತೆಗಳು', es: 'Ajustes y preferencias' },
  'Language Preference': { te: 'భాషా ప్రాధాన్యత', hi: 'भाषा प्राथमिकता', ta: 'மொழி விருப்பம்', kn: 'ಭಾಷೆಯ ಆದ್ಯತೆ', es: 'Preferencia de idioma' },
  'Choose your preferred display language. The entire Karya Nirvahak app switches immediately.': {
    te: 'మీకు ఇష్టమైన భాషను ఎంచుకోండి. మొత్తం Karya Nirvahak యాప్ వెంటనే మారుతుంది.',
    hi: 'अपनी पसंदीदा भाषा चुनें। पूरा Karya Nirvahak ऐप तुरंत बदल जाएगा।',
    ta: 'உங்கள் விருப்பமான மொழியைத் தேர்ந்தெடுக்கவும். முழு Karya Nirvahak செயலியும் உடனடியாக மாறும்.',
    kn: 'ನಿಮ್ಮ ಆದ್ಯತೆಯ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ. ಸಂಪೂರ್ಣ Karya Nirvahak ಆ್ಯಪ್ ತಕ್ಷಣವೇ ಬದಲಾಗುತ್ತದೆ.',
    es: 'Elige tu idioma preferido. Toda la aplicación Karya Nirvahak cambiará de inmediato.',
  },
  'Save Preferences': { te: 'ప్రాధాన్యతలను సేవ్ చేయండి', hi: 'प्राथमिकताएं सहेजें', ta: 'விருப்பங்களைச் சேமி', kn: 'ಆದ್ಯತೆಗಳನ್ನು ಉಳಿಸಿ', es: 'Guardar preferencias' },
  'Appearance & Theme': { te: 'రూపం & థీమ్', hi: 'रूप और थीम', ta: 'தோற்றம் & தீம்', kn: 'ನೋಟ ಮತ್ತು ಥೀಮ್', es: 'Apariencia y tema' },
  'Light Mode': { te: 'లైట్ మోడ్', hi: 'लाइट मोड', ta: 'லைட் மோட்', kn: 'ಲೈಟ್ ಮೋಡ್', es: 'Modo claro' },
  'Dark Mode': { te: 'డార్క్ మోడ్', hi: 'डार्क मोड', ta: 'டார்க் மோட்', kn: 'ಡಾರ್ಕ್ ಮೋಡ್', es: 'Modo oscuro' },
  'Switch between crisp Light Mode and comfortable Dark Mode across the entire app.': {
    te: 'మొత్తం యాప్‌లో స్పష్టమైన లైట్ మోడ్ మరియు సౌకర్యవంతమైన డార్క్ మోడ్ మధ్య మారండి.',
    hi: 'पूरे ऐप में साफ लाइट मोड और आरामदायक डार्क मोड के बीच स्विच करें।',
    ta: 'முழு செயலியிலும் லைட் மோட் மற்றும் டார்க் மோட் இடையே மாறவும்.',
    kn: 'ಸಂಪೂರ್ಣ ಆ್ಯಪ್‌ನಲ್ಲಿ ಲೈಟ್ ಮೋಡ್ ಮತ್ತು ಡಾರ್ಕ್ ಮೋಡ್ ನಡುವೆ ಬದಲಾಯಿಸಿ.',
    es: 'Cambia entre el modo claro y el modo oscuro en toda la aplicación.',
  },
};

export function translatePhrase(raw: string, lang: LanguageCode): string {
  if (lang === 'en' || !raw) return raw;
  const trimmed = raw.trim();
  if (!trimmed) return raw;

  const entry = PHRASES[trimmed];
  if (entry && entry[lang]) {
    return raw.replace(trimmed, entry[lang]);
  }

  // Dynamic pattern translations
  let out = trimmed;

  // "2.3 km away"
  const kmMatch = out.match(/^([\d.]+)\s+km away$/);
  if (kmMatch) {
    const n = kmMatch[1];
    const map: Record<Exclude<LanguageCode, 'en'>, string> = {
      te: `${n} కి.మీ దూరంలో`,
      hi: `${n} किमी दूर`,
      ta: `${n} கி.மீ தொலைவில்`,
      kn: `${n} ಕಿ.ಮೀ ದೂರದಲ್ಲಿ`,
      es: `a ${n} km`,
    };
    return raw.replace(trimmed, map[lang]);
  }

  // "120+ items" or "120+ items available"
  const itemsMatch = out.match(/^(\d+\+?)\s+items(\s+available)?$/);
  if (itemsMatch) {
    const n = itemsMatch[1];
    const map: Record<Exclude<LanguageCode, 'en'>, string> = {
      te: `${n} వస్తువులు${itemsMatch[2] ? ' అందుబాటులో' : ''}`,
      hi: `${n} सामान${itemsMatch[2] ? ' उपलब्ध' : ''}`,
      ta: `${n} பொருட்கள்${itemsMatch[2] ? ' கிடைக்கும்' : ''}`,
      kn: `${n} ವಸ್ತುಗಳು${itemsMatch[2] ? ' ಲಭ್ಯ' : ''}`,
      es: `${n} artículos${itemsMatch[2] ? ' disponibles' : ''}`,
    };
    return raw.replace(trimmed, map[lang]);
  }

  // "45 Available"
  const availMatch = out.match(/^(\d+)\s+Available$/);
  if (availMatch) {
    const n = availMatch[1];
    const map: Record<Exclude<LanguageCode, 'en'>, string> = {
      te: `${n} అందుబాటులో`,
      hi: `${n} उपलब्ध`,
      ta: `${n} கிடைக்கும்`,
      kn: `${n} ಲಭ್ಯವಿದೆ`,
      es: `${n} disponibles`,
    };
    return raw.replace(trimmed, map[lang]);
  }

  // "Min 20"
  const minMatch = out.match(/^Min\s+(\d+)$/);
  if (minMatch) {
    const n = minMatch[1];
    const map: Record<Exclude<LanguageCode, 'en'>, string> = {
      te: `కనీసం ${n}`,
      hi: `न्यूनतम ${n}`,
      ta: `குறைந்தபட்சம் ${n}`,
      kn: `ಕನಿಷ್ಠ ${n}`,
      es: `Mín ${n}`,
    };
    return raw.replace(trimmed, map[lang]);
  }

  // "Usually responds within X minutes"
  const respMatch = out.match(/^Usually responds within (\d+) minutes$/);
  if (respMatch) {
    const n = respMatch[1];
    const map: Record<Exclude<LanguageCode, 'en'>, string> = {
      te: `సాధారణంగా ${n} నిమిషాల్లో స్పందిస్తారు`,
      hi: `आमतौर पर ${n} मिनट में जवाब देते हैं`,
      ta: `வழக்கமாக ${n} நிமிடங்களில் பதிலளிப்பார்கள்`,
      kn: `ಸಾಮಾನ್ಯವಾಗಿ ${n} ನಿಮಿಷಗಳಲ್ಲಿ ಪ್ರತಿಕ್ರಿಯಿಸುತ್ತಾರೆ`,
      es: `Responde en unos ${n} minutos`,
    };
    return raw.replace(trimmed, map[lang]);
  }

  // "Discovering verified event rental shops near X"
  const discMatch = out.match(/^Discovering verified event rental shops near (.+)$/);
  if (discMatch) {
    const loc = discMatch[1];
    const map: Record<Exclude<LanguageCode, 'en'>, string> = {
      te: `${loc} సమీపంలోని ధృవీకరించబడిన అద్దె దుకాణాలు`,
      hi: `${loc} के पास सत्यापित इवेंट किराया दुकानें`,
      ta: `${loc} அருகிலுள்ள சரிபார்க்கப்பட்ட வாடகை கடைகள்`,
      kn: `${loc} ಹತ್ತಿರದ ಪರಿಶೀಲಿಸಿದ ಬಾಡಿಗೆ ಅಂಗಡಿಗಳು`,
      es: `Tiendas verificadas cerca de ${loc}`,
    };
    return raw.replace(trimmed, map[lang]);
  }

  // "Showing X rental items" / "Showing X nearby rental shops"
  const showMatch = out.match(/^Showing (\d+) (rental items?|nearby rental shops?)$/);
  if (showMatch) {
    const n = showMatch[1];
    const isShop = showMatch[2].includes('shop');
    const map: Record<Exclude<LanguageCode, 'en'>, string> = {
      te: isShop ? `సమీపంలోని ${n} అద్దె దుకాణాలు చూపుతోంది` : `${n} అద్దె వస్తువులు చూపుతోంది`,
      hi: isShop ? `पास की ${n} किराया दुकानें दिखा रहा है` : `${n} किराए के सामान दिखा रहा है`,
      ta: isShop ? `அருகிலுள்ள ${n} வாடகை கடைகள்` : `${n} வாடகை பொருட்கள்`,
      kn: isShop ? `ಹತ್ತಿರದ ${n} ಬಾಡಿಗೆ ಅಂಗಡಿಗಳು` : `${n} ಬಾಡಿಗೆ ವಸ್ತುಗಳು`,
      es: isShop ? `Mostrando ${n} tiendas cercanas` : `Mostrando ${n} artículos`,
    };
    return raw.replace(trimmed, map[lang]);
  }

  // "Deposit: ₹50/unit"
  const depMatch = out.match(/^Deposit:\s+(.+)\/unit$/);
  if (depMatch) {
    const amt = depMatch[1];
    const map: Record<Exclude<LanguageCode, 'en'>, string> = {
      te: `డిపాజిట్: ${amt}/యూనిట్`,
      hi: `जमा राशि: ${amt}/इकाई`,
      ta: `வைப்பு: ${amt}/அலகு`,
      kn: `ಠೇವಣಿ: ${amt}/ಘಟಕ`,
      es: `Depósito: ${amt}/unidad`,
    };
    return raw.replace(trimmed, map[lang]);
  }

  return raw;
}
