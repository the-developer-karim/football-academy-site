export type Lang = 'ar' | 'en';

type Entry = { ar: string; en: string };

const dict: Record<string, Entry> = {
    brand: { ar: 'أكاديمية البشير', en: 'Al-Basheer Academy' },
    brandSub: { ar: 'لكرة القدم', en: 'Football academy' },

    'nav.label': { ar: 'صفحات الموقع', en: 'Site pages' },
    'nav.home': { ar: 'الرئيسية', en: 'Home' },
    'nav.login': { ar: 'تسجيل الدخول', en: 'Sign in' },
    'nav.signup': { ar: 'إنشاء حساب', en: 'Create account' },
    'nav.dashboard': { ar: 'لوحتي', en: 'My dashboard' },
    'nav.logout': { ar: 'خروج', en: 'Sign out' },
    'nav.lang': { ar: 'تغيير اللغة', en: 'Change language' },

    'home.title': { ar: 'إدارة الأكاديمية من مكان واحد', en: 'Run the academy from one place' },
    'home.intro': {
        ar: 'بروفايل لكل لاعب، ومتابعة لأولياء الأمور، وقايمة لاعيبة لكل مدرب. كل حساب بيشوف اللي يخصه بس.',
        en: 'A profile for every player, follow-up for parents, and a squad list for each coach. Every account sees only what belongs to it.',
    },
    'home.ctaPrimary': { ar: 'أنشئ حساب', en: 'Create an account' },
    'home.ctaSecondary': { ar: 'تسجيل الدخول', en: 'Sign in' },
    'home.imageAlt': { ar: 'ملعب كرة قدم من فوق وقت الغروب', en: 'A football pitch seen from above at dusk' },

    'roles.label': { ar: 'كل حساب بيشوف إيه', en: 'What each account sees' },
    'role.player': { ar: 'لاعب', en: 'Player' },
    'role.parent': { ar: 'ولي أمر', en: 'Parent' },
    'role.coach': { ar: 'مدرب', en: 'Coach' },
    'role.player.desc': {
        ar: 'بروفايله الشخصي، فريقه، حضوره، والحصص الجاية.',
        en: 'Their own profile, team, attendance and upcoming sessions.',
    },
    'role.player.sees': { ar: 'بيشوف بروفايله هو بس', en: 'Sees only their own profile' },
    'role.parent.desc': {
        ar: 'اللاعيبة المربوطين بحسابه، حضورهم، وحالة الاشتراك.',
        en: 'The players linked to the account, their attendance and subscription status.',
    },
    'role.parent.sees': { ar: 'بيشوف اللاعيبة المربوطين بيه بس', en: 'Sees only the linked players' },
    'role.coach.desc': {
        ar: 'كل لاعيبة فريقه، بالمركز والحضور.',
        en: 'Every player on their team, with position and attendance.',
    },
    'role.coach.sees': { ar: 'بيشوف لاعيبة فريقه بس', en: 'Sees only the team players' },

    'steps.label': { ar: 'إزاي الحساب بيتربط', en: 'How accounts get linked' },
    'steps.1': {
        ar: 'بتعمل حساب وتختار نوعك: لاعب، ولي أمر، أو مدرب.',
        en: 'Create an account and choose your type: player, parent or coach.',
    },
    'steps.2': {
        ar: 'ولي الأمر بياخد كود دعوة من إدارة الأكاديمية أو من حساب اللاعب، وبيربط بيه اللاعيبة بتوعه.',
        en: 'A parent gets an invite code from the academy admin or from the player account, and links their players with it.',
    },
    'steps.3': {
        ar: 'المدرب بيتضاف على الفريق، وبيشوف لاعيبة الفريق ده بس.',
        en: 'A coach is added to a team and sees only the players on that team.',
    },

    'note.title': { ar: 'نسخة للمراجعة', en: 'Draft for review' },
    'note.body': {
        ar: 'صورة الملعب مؤقتة. الصلاحيات هنا للعرض، والتحقق الحقيقي منها بيتم على السيرفر لما نربط قاعدة البيانات.',
        en: 'The pitch photo is a placeholder. Permissions here are for the demo; the real check runs on the server once we connect a database.',
    },
    'auth.demoNote': {
        ar: 'الدخول في النسخة دي تجريبي ومش متوصل بقاعدة بيانات. جرّب أي نوع حساب تشوف لوحته.',
        en: 'Sign-in here is a demo and is not connected to a database. Try any account type to see its dashboard.',
    },

    'login.title': { ar: 'تسجيل الدخول', en: 'Sign in' },
    'login.intro': {
        ar: 'ادخل بالبريد أو رقم الموبايل وكلمة السر.',
        en: 'Sign in with your email or phone number and password.',
    },
    'login.contact': { ar: 'البريد أو رقم الموبايل', en: 'Email or phone number' },
    'login.password': { ar: 'كلمة السر', en: 'Password' },
    'login.submit': { ar: 'دخول', en: 'Sign in' },
    'login.error': { ar: 'اكتب البريد وكلمة السر الأول.', en: 'Enter your email and password first.' },
    'login.chooseRole': { ar: 'اختار نوع الحساب اللي عايز تشوفه', en: 'Choose the account type to open' },
    'login.chooseRoleIntro': {
        ar: 'النسخة دي للعرض، فالدخول بيفتح لوحة أي نوع تختاره هنا.',
        en: 'This build is a demo, so signing in opens the dashboard of whichever type you pick here.',
    },
    'login.back': { ar: 'رجوع', en: 'Back' },

    'signup.title': { ar: 'إنشاء حساب', en: 'Create an account' },
    'signup.intro': { ar: 'اختار نوع الحساب وكمّل بياناتك.', en: 'Choose your account type, then fill in your details.' },
    'signup.type': { ar: 'نوع الحساب', en: 'Account type' },
    'signup.name': { ar: 'الاسم بالكامل', en: 'Full name' },
    'signup.contact': { ar: 'البريد أو رقم الموبايل', en: 'Email or phone number' },
    'signup.password': { ar: 'كلمة السر', en: 'Password' },
    'signup.year': { ar: 'سنة الميلاد', en: 'Birth year' },
    'signup.team': { ar: 'الفريق', en: 'Team' },
    'signup.invite': { ar: 'كود دعوة اللاعب', en: 'Player invite code' },
    'signup.inviteHint': {
        ar: 'الكود بيجي من إدارة الأكاديمية أو من حساب اللاعب.',
        en: 'The code comes from the academy admin or from the player account.',
    },
    'signup.submit': { ar: 'إنشاء الحساب', en: 'Create account' },
    'signup.error.type': { ar: 'اختار نوع الحساب الأول.', en: 'Choose an account type first.' },
    'signup.error.fields': { ar: 'كمّل الاسم والبريد وكلمة السر.', en: 'Fill in your name, email and password.' },

    'dash.welcome': { ar: 'أهلاً', en: 'Welcome' },
    'dash.account.player': { ar: 'حساب لاعب', en: 'Player account' },
    'dash.account.parent': { ar: 'حساب ولي أمر', en: 'Parent account' },
    'dash.account.coach': { ar: 'حساب مدرب', en: 'Coach account' },
    'dash.permissions': { ar: 'صلاحياتك', en: 'Your permissions' },
    'dash.scope.player': {
        ar: 'إنت بتشوف بروفايلك إنت بس، ومفيش أي لاعيبة تانية ظاهرة هنا.',
        en: 'You see only your own profile; no other players appear here.',
    },
    'dash.scope.parent': {
        ar: 'إنت بتشوف اللاعيبة المربوطين بحسابك بس، والربط بيتأكد منه الأدمن.',
        en: 'You see only the players linked to your account, and an admin confirms each link.',
    },
    'dash.scope.coach': {
        ar: 'إنت بتشوف لاعيبة فريقك بس، مش الأكاديمية كلها.',
        en: 'You see only the players on your team, not the whole academy.',
    },
    'dash.profile': { ar: 'بروفايلي', en: 'My profile' },
    'dash.team': { ar: 'الفريق', en: 'Team' },
    'dash.position': { ar: 'المركز', en: 'Position' },
    'dash.year': { ar: 'سنة الميلاد', en: 'Birth year' },
    'dash.jersey': { ar: 'رقم القميص', en: 'Shirt number' },
    'dash.coachName': { ar: 'المدرب', en: 'Coach' },
    'dash.follow': { ar: 'الحضور والحصص', en: 'Attendance and sessions' },
    'dash.attendance': { ar: 'الحضور', en: 'Attendance' },
    'dash.next': { ar: 'الحصة الجاية', en: 'Next session' },
    'dash.ofSessions': { ar: 'من 25 حصة', en: 'of 25 sessions' },
    'dash.pitch': { ar: 'الملعب الرئيسي', en: 'Main pitch' },
    'dash.children': { ar: 'اللاعيبة المربوطين بيك', en: 'Your linked players' },
    'dash.fee': { ar: 'الاشتراك', en: 'Subscription' },
    'dash.fee.ok': { ar: 'مدفوع لحد ديسمبر', en: 'Paid through December' },
    'dash.fee.late': { ar: 'متأخر شهر واحد', en: 'One month overdue' },
    'dash.squad': { ar: 'الفريق', en: 'The squad' },
    'dash.count': { ar: 'عدد اللاعبين', en: 'Players' },
    'dash.avg': { ar: 'متوسط الحضور', en: 'Average attendance' },
    'dash.roster': { ar: 'اللاعيبة', en: 'Players' },
    'dash.noSession': { ar: 'إنت مش داخل بحساب.', en: 'You are not signed in.' },
    'dash.noSessionBody': {
        ar: 'ادخل الأول أو اعمل حساب جديد عشان تشوف اللوحة.',
        en: 'Sign in or create an account to see the dashboard.',
    },
    'dash.playersCount': { ar: '6 لاعيبة', en: '6 players' },

    closing: {
        ar: 'نسخة أولى للمراجعة، ببيانات تجريبية. آخر تحديث الجمعة 4 ديسمبر 2026.',
        en: 'Draft for review, with demo data. Last updated Fri 4 Dec 2026.',
    },

    'hero.eyebrow': { ar: 'منصة إدارة الأكاديميات الرياضية', en: 'Sports academy management platform' },
    'stats.players': { ar: 'لاعب في الفريق التجريبي', en: 'Players in the demo squad' },
    'stats.attendance': { ar: 'متوسط الحضور', en: 'Average attendance' },
    'stats.roles': { ar: 'أنواع حسابات', en: 'Account types' },
    'hero.next': { ar: 'الحصة القادمة', en: 'Next session' },
    'features.label': { ar: 'المميزات', en: 'Features' },
    'features.title': { ar: 'كل اللي الأكاديمية محتاجاه في مكان واحد', en: 'Everything your academy needs in one place' },
    'features.sub': { ar: 'من أول التسجيل لحد متابعة الحضور والاشتراكات.', en: 'From sign-up to attendance and subscriptions.' },
    'f1.title': { ar: 'حسابات منفصلة', en: 'Separate accounts' },
    'f1.desc': { ar: 'لاعب وولي أمر ومدرب، وكل واحد يشوف الخاص بيه بس.', en: 'Player, parent and coach, each sees only their own scope.' },
    'f2.title': { ar: 'متابعة الحضور', en: 'Attendance tracking' },
    'f2.desc': { ar: 'نسبة حضور كل لاعب وحضور الفريق كله بنظرة واحدة.', en: 'Each player and the whole squad at a glance.' },
    'f3.title': { ar: 'مواعيد الحصص', en: 'Session schedule' },
    'f3.desc': { ar: 'الحصة الجاية ومكانها قدام اللاعب وولي الأمر والمدرب.', en: 'The next session and pitch, visible to everyone concerned.' },
    'f4.title': { ar: 'الاشتراكات', en: 'Subscriptions' },
    'f4.desc': { ar: 'ولي الأمر يعرف حالة اشتراك كل ابن من غير ما يسأل.', en: 'Parents see each child\'s subscription status without asking.' },
    'f5.title': { ar: 'ربط ولي الأمر باللاعب', en: 'Parent linking' },
    'f5.desc': { ar: 'كود دعوة يربط حساب ولي الأمر بلاعبيه بأمان.', en: 'An invite code links a parent account to their players.' },
    'f6.title': { ar: 'تقييم المدرب', en: 'Coach evaluations' },
    'f6.desc': { ar: 'ملاحظات المدرب على كل لاعب (قريبا في المرحلة الجاية).', en: 'Coach notes per player (coming in the next phase).' },
    'cta.title': { ar: 'جاهز تجرب أكاديمية البشير؟', en: 'Ready to try Al-Basheer Academy?' },
    'cta.body': { ar: 'ادخل على النسخة التجريبية وشوف شاشة كل دور.', en: 'Open the demo and see each role\'s screen.' },
    'footer.demo': { ar: 'نسخة تجريبية ببيانات وهمية.', en: 'Demo version with fictional data.' },
    'footer.rights': { ar: 'أكاديمية البشير لكرة القدم', en: 'Al-Basheer Football Academy' },
    'auth.side.login': { ar: 'أهلا بعودتك', en: 'Welcome back' },
    'auth.side.signup': { ar: 'ابدأ مع أكاديمية البشير', en: 'Join Al-Basheer Academy' },
    'auth.side.body': { ar: 'تابع الحضور والحصص والاشتراكات من أي موبايل.', en: 'Follow attendance, sessions and subscriptions from any phone.' },
    'dash.fee.label': { ar: 'الاشتراك', en: 'Subscription' },
};

export function t(lang: Lang, key: string): string {
    const entry = dict[key];
    if (!entry) return key;
    return entry[lang];
}
