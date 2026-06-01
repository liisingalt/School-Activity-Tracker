import { Document, Page, Text, View, StyleSheet, Svg, Path, Circle } from "@react-pdf/renderer";

const MOTIVATIONAL_QUOTES = [
  "Iga samm, mille Sa astud, viib Sind natuke kaugemale kui eile.",
  "Sa ei pea olema kiireim, Sa pead lihtsalt liikuma.",
  "Parim päev liikuda on täna.",
  "Keha on Su kõige ustavam kaaslane — hoolitse tema eest.",
  "Mitte kiirus, vaid järjekindlus viib Sind eesmärgini.",
  "Sa suudad rohkem, kui Sa arvad.",
  "Mida rohkem Sa liigud, seda kergem on liikuda.",
  "Käi enda rada, mitte kellegi teise oma.",
  "Harjumus algab ühest otsusest.",
  "Kilomeetrid kogunevad meetritest.",
  "Sportlik elu ei tähenda täiuslikkust, vaid liikumist.",
  "Iga kord, kui Sa end kokku võtad, kasvad Sa veidi.",
  "Tuul saab olla takistus või jõud — Sa valid.",
  "Tervis on parim investeering, mida Sa saad teha.",
  "Liikumine on kehale, mida lugemine on mõistusele.",
  "Täna tegid Sa midagi, mis homset Sind tänab.",
  "Mitte edu, vaid püüdlus teeb Sind edukaks.",
  "Iga km, mille Sa kirja panid, on tõestus Sinu tahtest.",
  "Keha kuulab, mida pea käsib — käsi targasti.",
  "Liigu mitte sellepärast, et pead, vaid sellepärast, et saad.",
  "Mängi, jookse, liigu — see ongi elu.",
  "Sa ei kaota midagi, kui proovid.",
  "Parimad hetked sünnivad värskes õhus.",
  "Sa ei pea võistlema kellegagi peale eilse enda.",
  "Rõõm liikumisest on tasuta ja alati saadaval.",
  "Millest Sa unistasid, selleni Sa ka jõuad — samm sammult.",
  "Sa ei tee seda kellegi teise jaoks — Sa teed seda enda jaoks.",
  "Liikumine ei ole karistus, see on privileeg.",
  "Mida Sa täna teed, see kujundab seda, kes Sa homme oled.",
  "Sina määrad oma tempo.",
  "Väikesed võidud kokku on suur võit.",
  "Hea enesetunne algab esimesest sammust.",
  "Sa ei vaja ideaalseid tingimusi, Sa vajad otsust.",
  "Töökas võidab andeka siis, kui andekas ei tööta.",
  "Ära soovi, et see oleks lihtsam — soovi, et Sina oleksid parem.",
  "Asjad ei muutu lihtsamaks — Sina muutud paremaks.",
  "Igal võitjal on päevi, mil ta ei tahtnud — aga ta läks ikkagi.",
  "Väsimus on ajutine, see mida Sa saavutad, jääb.",
  "Keegi ei kahetse seda, et ta liikus.",
  "Sa oled alati võimeline üheks sammukeseks rohkem.",
];

function stableHashIndex(str: string, mod: number): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash % mod;
}

export interface DiplomaStudent {
  id: string;
  full_name: string;
  display_name: string;
  class_number: number;
  team_name: string;
  yearPoints: number;
  yearKm: number;
  yearMinutes: number;
  yearStreak: number;
  schoolYear: string;
}

const GREEN_DARK = "#1a472a";
const GREEN_MID = "#2d6a4f";
const GREEN_LIGHT = "#f0fdf4";
const GREEN_BORDER = "#bbf7d0";
const GOLD = "#d4a017";
const GRAY_TEXT = "#6b7280";
const GRAY_LIGHT = "#9ca3af";
const TEXT_DARK = "#111827";
const TEXT_BODY = "#374151";

const s = StyleSheet.create({
  page: {
    width: "210mm",
    height: "297mm",
    padding: "16mm",
    backgroundColor: "white",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  inner: {
    width: "100%",
    height: "100%",
    border: `3pt solid ${GREEN_DARK}`,
    borderRadius: 6,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    padding: "14mm",
  },
  innerBorder: {
    position: "absolute",
    top: 5,
    left: 5,
    right: 5,
    bottom: 5,
    border: `1pt solid ${GREEN_DARK}`,
    borderRadius: 4,
    opacity: 0.35,
  },
  school: {
    fontSize: 10,
    fontWeight: "bold",
    color: GREEN_MID,
    textTransform: "uppercase",
    letterSpacing: 2,
    textAlign: "center",
    marginBottom: 6,
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: GREEN_DARK,
    textTransform: "uppercase",
    letterSpacing: 3,
    textAlign: "center",
    lineHeight: 1.1,
    marginBottom: 6,
  },
  year: {
    fontSize: 9,
    color: GRAY_TEXT,
    textAlign: "center",
    marginTop: 2,
    letterSpacing: 1,
  },
  divider: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
    marginVertical: 14,
  },
  star: {
    fontSize: 14,
    color: GOLD,
  },
  recipientLabel: {
    fontSize: 8,
    color: GRAY_TEXT,
    textTransform: "uppercase",
    letterSpacing: 1.5,
    textAlign: "center",
    marginBottom: 8,
    fontStyle: "italic",
  },
  name: {
    fontSize: 26,
    fontWeight: "bold",
    color: TEXT_DARK,
    textAlign: "center",
    lineHeight: 1.1,
    marginBottom: 6,
  },
  team: {
    fontSize: 10,
    fontWeight: "bold",
    color: GREEN_MID,
    textAlign: "center",
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  achievement: {
    fontSize: 9,
    color: TEXT_BODY,
    textAlign: "center",
    fontStyle: "italic",
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
    marginBottom: 16,
    flexWrap: "wrap",
  },
  statBox: {
    backgroundColor: GREEN_LIGHT,
    border: `1pt solid ${GREEN_BORDER}`,
    borderRadius: 5,
    paddingVertical: 7,
    paddingHorizontal: 10,
    minWidth: 38,
    alignItems: "center",
  },
  statIcon: {
    marginBottom: 3,
    alignItems: "center",
  },
  statValue: {
    fontSize: 16,
    fontWeight: "bold",
    color: TEXT_DARK,
    textAlign: "center",
    lineHeight: 1,
  },
  statLabel: {
    fontSize: 7,
    color: GRAY_TEXT,
    textAlign: "center",
    marginTop: 2,
  },
  quote: {
    fontSize: 16,
    fontStyle: "italic",
    color: GRAY_TEXT,
    textAlign: "center",
    marginTop: 14,
    maxWidth: "130mm",
    lineHeight: 1.5,
  },
  footer: {
    marginTop: "auto",
    width: "100%",
    alignItems: "center",
  },
  footerLine: {
    width: "100%",
    borderTopWidth: 1,
    borderTopColor: "#d1d5db",
    marginBottom: 4,
  },
  footerText: {
    fontSize: 7.5,
    color: GRAY_LIGHT,
    textAlign: "center",
    letterSpacing: 0.5,
  },
});

function DiplomaPage({ student }: { student: DiplomaStudent }) {
  const totalHours = Math.floor(student.yearMinutes / 60);
  const remainingMins = student.yearMinutes % 60;
  const minutesLabel =
    totalHours > 0
      ? `${totalHours}h ${remainingMins}min`
      : `${student.yearMinutes}min`;

  const showQuote = student.class_number >= 1 && student.class_number <= 9;
  const quote = showQuote
    ? MOTIVATIONAL_QUOTES[stableHashIndex(student.id, MOTIVATIONAL_QUOTES.length)]
    : null;

  const kmLabel = student.yearKm > 0
    ? student.yearKm.toLocaleString("et-EE")
    : "—";
  const minLabel = student.yearMinutes > 0 ? minutesLabel : "—";

  return (
    <Page size="A4" style={s.page}>
      <View style={s.inner}>
        <View style={s.innerBorder} />

        {/* Header */}
        <Text style={s.school}>Pöide Kool</Text>
        <Text style={s.title}>LIIKUMISDIPLOM</Text>
        <Text style={s.year}>{student.schoolYear}</Text>

        {/* Stars */}
        <View style={s.divider}>
          <Text style={s.star}>★</Text>
          <Text style={s.star}>★</Text>
          <Text style={s.star}>★</Text>
        </View>

        {/* Recipient */}
        <Text style={s.recipientLabel}>Tunnustusega on pärjatud</Text>
        <Text style={s.name}>{student.full_name}</Text>
        <Text style={s.team}>{student.team_name}</Text>
        <Text style={s.achievement}>
          aktiivse liikumise eest õppeaastal {student.schoolYear}
        </Text>

        {/* Stats */}
        <View style={s.statsRow}>
          <View style={s.statBox}>
            <View style={s.statIcon}>
              <Svg width={14} height={14} viewBox="0 0 24 24">
                <Circle cx={12} cy={8} r={6} stroke={GREEN_MID} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                <Path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11" stroke={GREEN_MID} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </View>
            <Text style={s.statValue}>{student.yearPoints}</Text>
            <Text style={s.statLabel}>aktiivset päeva</Text>
          </View>
          <View style={s.statBox}>
            <View style={s.statIcon}>
              <Svg width={14} height={14} viewBox="0 0 24 24">
                <Path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" stroke={GREEN_MID} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </View>
            <Text style={s.statValue}>{student.yearStreak}</Text>
            <Text style={s.statLabel}>pikim seeria</Text>
          </View>
          <View style={s.statBox}>
            <View style={s.statIcon}>
              <Svg width={14} height={14} viewBox="0 0 24 24">
                <Path d="M3 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0" stroke={GREEN_MID} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                <Path d="M17 5a2 2 0 1 0 4 0 2 2 0 0 0-4 0" stroke={GREEN_MID} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                <Path d="M9 17h6a4 4 0 0 0 0-8H6a4 4 0 0 1 0-8h2" stroke={GREEN_MID} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </View>
            <Text style={s.statValue}>{kmLabel}</Text>
            <Text style={s.statLabel}>kilomeetrit</Text>
          </View>
          <View style={s.statBox}>
            <View style={s.statIcon}>
              <Svg width={14} height={14} viewBox="0 0 24 24">
                <Circle cx={12} cy={12} r={10} stroke={GREEN_MID} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                <Path d="M12 6v6l4 2" stroke={GREEN_MID} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </View>
            <Text style={s.statValue}>{minLabel}</Text>
            <Text style={s.statLabel}>liikumist kokku</Text>
          </View>
        </View>

        {/* Quote */}
        {quote && <Text style={s.quote}>{quote}</Text>}

        {/* Footer */}
        <View style={s.footer}>
          <View style={s.footerLine} />
          <Text style={s.footerText}>★  Tubli töö! Jätka liikumist!  ★</Text>
        </View>
      </View>
    </Page>
  );
}

export default function DiplomaDocument({ students }: { students: DiplomaStudent[] }) {
  return (
    <Document title="Liikumisdiplomid" author="Pöide Kool">
      {students.map((student) => (
        <DiplomaPage key={student.id} student={student} />
      ))}
    </Document>
  );
}
