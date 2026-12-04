export type LText = { ar: string; en: string };

export type Player = {
    id: string;
    name: LText;
    position: LText;
    year: number;
    jersey: number;
    attended: number;
    total: number;
    fee: 'ok' | 'late';
};

export const team: LText = { ar: 'فريق 2011', en: '2011 squad' };
export const coachName: LText = { ar: 'كابتن طارق شعبان', en: 'Coach Tarek Shaaban' };
export const parentName: LText = { ar: 'أحمد عادل', en: 'Ahmed Adel' };
export const pitchName: LText = { ar: 'الملعب الرئيسي', en: 'Main pitch' };
export const nextSession: LText = { ar: 'السبت 5 ديسمبر، 4:30 م', en: 'Sat 5 Dec, 4:30 pm' };

export const players: Player[] = [
    {
        id: 'p1',
        name: { ar: 'يوسف عادل', en: 'Youssef Adel' },
        position: { ar: 'مهاجم', en: 'Forward' },
        year: 2011,
        jersey: 9,
        attended: 23,
        total: 25,
        fee: 'ok',
    },
    {
        id: 'p2',
        name: { ar: 'كريم سمير', en: 'Karim Samir' },
        position: { ar: 'حارس مرمى', en: 'Goalkeeper' },
        year: 2012,
        jersey: 1,
        attended: 24,
        total: 25,
        fee: 'ok',
    },
    {
        id: 'p3',
        name: { ar: 'زياد مصطفى', en: 'Ziad Mostafa' },
        position: { ar: 'مدافع', en: 'Defender' },
        year: 2011,
        jersey: 4,
        attended: 19,
        total: 25,
        fee: 'ok',
    },
    {
        id: 'p4',
        name: { ar: 'عمر خالد', en: 'Omar Khaled' },
        position: { ar: 'وسط', en: 'Midfielder' },
        year: 2012,
        jersey: 6,
        attended: 21,
        total: 25,
        fee: 'late',
    },
    {
        id: 'p5',
        name: { ar: 'آدم فتحي', en: 'Adam Fathy' },
        position: { ar: 'مهاجم', en: 'Forward' },
        year: 2012,
        jersey: 11,
        attended: 22,
        total: 25,
        fee: 'ok',
    },
    {
        id: 'p6',
        name: { ar: 'مالك عادل', en: 'Malek Adel' },
        position: { ar: 'وسط', en: 'Midfielder' },
        year: 2013,
        jersey: 8,
        attended: 18,
        total: 25,
        fee: 'late',
    },
];

export const playerAccount = players[0];
export const parentChildren = [players[0], players[5]];

export function percent(player: Player): number {
    return Math.round((player.attended / player.total) * 100);
}

export function averageAttendance(): number {
    const total = players.reduce((sum, player) => sum + percent(player), 0);
    return Math.round(total / players.length);
}
