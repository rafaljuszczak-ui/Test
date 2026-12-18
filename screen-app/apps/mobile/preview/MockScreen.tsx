// Drawn sample phone screens for the browser preview, standing in for a
// streamer's live (delayed, filtered) screen.
import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import type { ScreenKind } from './data';

const FILL = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

export function MockScreen({ kind, style }: { kind: ScreenKind; style?: StyleProp<ViewStyle> }) {
  const Screen = screens[kind];
  return (
    <View style={[FILL, style, { overflow: 'hidden' }]}>
      <Screen />
    </View>
  );
}

/** The privacy relay paints the streamer's status bar black (notification icons stay private). */
function StatusBar(_: { dark?: boolean }) {
  return <View style={m.status} />;
}

function Page({ bg, dark, children }: { bg: string; dark?: boolean; children: ReactNode }) {
  return (
    <View style={[FILL, { backgroundColor: bg }]}>
      <StatusBar dark={dark} />
      {children}
    </View>
  );
}

function Lines({ n, color = '#D9D9DE', widths = [100, 96, 98, 72] }: { n: number; color?: string; widths?: number[] }) {
  return (
    <View style={{ gap: 9 }}>
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ height: 9, borderRadius: 5, backgroundColor: color, width: `${widths[i % widths.length]}%` }} />
      ))}
    </View>
  );
}

function Shopping() {
  const items = [
    ['Śniegowce Alpine', '289 zł', '#C58B5A'],
    ['Trapery skórzane', '349 zł', '#3F3A36'],
    ['Botki na futerku', '219 zł', '#B9B2A6'],
    ['Buty trekkingowe', '399 zł', '#5B6B4E'],
    ['Kozaki za kolano', '459 zł', '#1F1F24'],
    ['Sneakersy zimowe', '259 zł', '#D9D4CC'],
  ];
  return (
    <Page bg="#F5F5F7">
      <View style={{ paddingHorizontal: 14, gap: 10 }}>
        <View style={m.search}>
          <Text style={{ color: '#666' }}>🔍  buty zimowe damskie 38</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {['Do 400 zł', 'Wodoodporne', 'Rozmiar 38', 'Darmowa dostawa'].map((c, i) => (
            <View key={c} style={[m.chip, i === 0 && { backgroundColor: '#FF6A00', borderColor: '#FF6A00' }]}>
              <Text style={{ fontSize: 11, color: i === 0 ? '#fff' : '#333', fontWeight: '600' }}>{c}</Text>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {items.map(([name, price, color]) => (
            <View key={name} style={m.card}>
              <View style={[m.cardImg, { backgroundColor: '#ECEAE6' }]}>
                <View style={{ width: 84, height: 46, backgroundColor: color, borderTopLeftRadius: 40, borderTopRightRadius: 12, borderBottomLeftRadius: 8, borderBottomRightRadius: 8 }} />
                <View style={{ width: 96, height: 8, backgroundColor: '#2B2B2B', borderRadius: 4, marginTop: -2 }} />
              </View>
              <Text style={m.cardName}>{name}</Text>
              <Text style={m.cardPrice}>{price}</Text>
              <Text style={{ fontSize: 10, color: '#2E7D32' }}>★ 4,{(name.length % 5) + 4} · dostawa jutro</Text>
            </View>
          ))}
        </View>
      </View>
    </Page>
  );
}

function Chess() {
  const rows = ['♜♞♝♛♚♝ ♜', '♟♟♟ ♟♟♟♟', '  ♞     ', '   ♟    ', '   ♙♙   ', '  ♘  ♘  ', '♙♙♙  ♙♙♙', '♖ ♗♕♔♗ ♖'];
  return (
    <Page bg="#302E2B" dark>
      <View style={{ paddingHorizontal: 12, gap: 10, marginTop: 26 }}>
        <View style={m.player}>
          <View style={[m.avatar, { backgroundColor: '#7A6' }]} />
          <Text style={m.playerName}>Przeciwnik (1488)</Text>
          <Text style={m.clock}>4:12</Text>
        </View>
        <View style={{ aspectRatio: 1, width: '100%', borderRadius: 4, overflow: 'hidden' }}>
          {rows.map((row, r) => (
            <View key={r} style={{ flex: 1, flexDirection: 'row' }}>
              {row.split('').map((p, c) => (
                <View key={c} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: (r + c) % 2 ? '#769656' : '#EEEED2' }}>
                  <Text style={{ fontSize: 30, color: '#111' }}>{p.trim()}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>
        <View style={m.player}>
          <View style={[m.avatar, { backgroundColor: '#5CE1FF' }]} />
          <Text style={m.playerName}>Ja (1502)</Text>
          <Text style={[m.clock, { backgroundColor: '#fff', color: '#111' }]}>3:57</Text>
        </View>
        <Text style={{ color: '#bbb', fontSize: 13 }}>1. e4 e5 2. Nf3 Nc6 3. Nc3 Nf6 4. d4 …</Text>
      </View>
    </Page>
  );
}

function News() {
  return (
    <Page bg="#FFFFFF">
      <View style={{ backgroundColor: '#B00020', paddingHorizontal: 14, paddingVertical: 10 }}>
        <Text style={{ color: '#fff', fontWeight: '900', fontSize: 18, letterSpacing: 0.5 }}>WIADOMOŚCI 24</Text>
      </View>
      <View style={{ padding: 14, gap: 12 }}>
        <Text style={{ fontSize: 11, fontWeight: '700', color: '#B00020' }}>KRAJ · 8:31</Text>
        <Text style={{ fontSize: 24, fontWeight: '800', color: '#111', lineHeight: 29 }}>
          Pierwszy śnieg w Warszawie. Kierowcy, uważajcie na mosty
        </Text>
        <View style={{ height: 170, borderRadius: 10, backgroundColor: '#9DB4C8', overflow: 'hidden', justifyContent: 'flex-end' }}>
          <View style={{ height: 60, backgroundColor: '#E8EEF2' }} />
          <View style={{ position: 'absolute', left: 40, bottom: 50, width: 70, height: 90, backgroundColor: '#5E6E7B' }} />
          <View style={{ position: 'absolute', left: 130, bottom: 50, width: 50, height: 120, backgroundColor: '#6F808E' }} />
          <View style={{ position: 'absolute', right: 40, bottom: 50, width: 90, height: 70, backgroundColor: '#55626D' }} />
        </View>
        <Text style={{ fontSize: 15, color: '#333', lineHeight: 22 }}>
          Synoptycy zapowiadają do 10 cm śniegu do wieczora. Drogowcy wysłali na ulice wszystkie pługi i apelują o ostrożność.
        </Text>
        <Lines n={6} />
      </View>
    </Page>
  );
}

function Maps() {
  return (
    <Page bg="#EDE9DF">
      <View style={[FILL, { top: 0 }]}>
        <View style={{ position: 'absolute', left: -40, top: 160, width: 520, height: 14, backgroundColor: '#fff', transform: [{ rotate: '-18deg' }] }} />
        <View style={{ position: 'absolute', left: 120, top: -20, width: 14, height: 900, backgroundColor: '#fff', transform: [{ rotate: '12deg' }] }} />
        <View style={{ position: 'absolute', left: -20, top: 430, width: 520, height: 10, backgroundColor: '#FCE29B', transform: [{ rotate: '8deg' }] }} />
        <View style={{ position: 'absolute', left: 30, top: 250, width: 130, height: 110, borderRadius: 40, backgroundColor: '#C8DFB4' }} />
        <View style={{ position: 'absolute', right: 10, top: 520, width: 160, height: 140, borderRadius: 60, backgroundColor: '#C8DFB4' }} />
        <View style={{ position: 'absolute', right: -30, top: 120, width: 140, height: 90, borderRadius: 50, backgroundColor: '#AECDE8' }} />
        <View style={{ position: 'absolute', left: 160, top: 210, width: 8, height: 420, backgroundColor: '#1A73E8', borderRadius: 4, transform: [{ rotate: '22deg' }] }} />
        <View style={[m.pin, { left: 238, top: 600 }]} />
        <View style={[m.pin, { left: 80, top: 200, backgroundColor: '#1A73E8' }]} />
      </View>
      <View style={[m.search, { marginHorizontal: 14 }]}>
        <Text style={{ color: '#333' }}>📍 Zakopane, Krupówki</Text>
      </View>
    </Page>
  );
}

function Recipe() {
  const items = ['500 g mąki', '250 ml ciepłej wody', '2 łyżki oleju', '400 g ziemniaków', '250 g twarogu', '1 cebula, sól, pieprz'];
  return (
    <Page bg="#FFFDF8">
      <View style={{ padding: 14, gap: 12 }}>
        <View style={{ height: 190, borderRadius: 14, backgroundColor: '#F2D8A7', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10, flexWrap: 'wrap', padding: 20 }}>
          {Array.from({ length: 7 }, (_, i) => (
            <View key={i} style={{ width: 62, height: 34, backgroundColor: '#FBEFD5', borderTopLeftRadius: 34, borderTopRightRadius: 34, borderWidth: 2, borderColor: '#E8C98E' }} />
          ))}
        </View>
        <Text style={{ fontSize: 24, fontWeight: '800', color: '#3A2A12' }}>Pierogi ruskie babci Zosi</Text>
        <Text style={{ color: '#8A6D3B', fontWeight: '600' }}>⏱ 90 min · 4 porcje · łatwe</Text>
        <Text style={{ fontSize: 16, fontWeight: '800', color: '#3A2A12', marginTop: 6 }}>Składniki</Text>
        {items.map((i, n) => (
          <Text key={i} style={{ fontSize: 15, color: '#3A2A12' }}>
            {n < 2 ? '☑' : '☐'}  {i}
          </Text>
        ))}
      </View>
    </Page>
  );
}

function Sudoku() {
  const grid = '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';
  return (
    <Page bg="#F4F6FA">
      <View style={{ padding: 14, gap: 12, marginTop: 20 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ fontWeight: '700', color: '#344' }}>Ekspert</Text>
          <Text style={{ color: '#677' }}>Błędy: 1/3</Text>
          <Text style={{ color: '#677' }}>⏱ 12:48</Text>
        </View>
        <View style={{ aspectRatio: 1, borderWidth: 2, borderColor: '#344' }}>
          {Array.from({ length: 9 }, (_, r) => (
            <View key={r} style={{ flex: 1, flexDirection: 'row', borderBottomWidth: r === 2 || r === 5 ? 2 : r < 8 ? 0.5 : 0, borderColor: '#344' }}>
              {Array.from({ length: 9 }, (_, c) => {
                const v = grid[r * 9 + c];
                const selected = r === 4 && c === 4;
                return (
                  <View key={c} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? '#BBDEFB' : r === 4 || c === 4 ? '#E3EEF9' : '#fff', borderRightWidth: c === 2 || c === 5 ? 2 : c < 8 ? 0.5 : 0, borderColor: '#344' }}>
                    <Text style={{ fontSize: 20, color: v === '.' ? '#1A73E8' : '#223', fontWeight: v === '.' ? '400' : '600' }}>{v === '.' ? ((r * 7 + c * 3) % 9 === 0 ? String(((r + c) % 9) + 1) : '') : v}</Text>
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </View>
    </Page>
  );
}

function Reading() {
  return (
    <Page bg="#F4ECD8">
      <View style={{ paddingHorizontal: 24, paddingTop: 40, gap: 14 }}>
        <Text style={{ fontFamily: 'serif', fontSize: 13, color: '#7A6A4F', textAlign: 'center' }}>Rozdział 7</Text>
        <Text style={{ fontFamily: 'serif', fontSize: 17, lineHeight: 27, color: '#2E2618' }}>
          Komisarz odłożył telefon na blat i przez dłuższą chwilę patrzył w okno. Na Pradze zapalały się pierwsze latarnie, a deszcz
          zamieniał się powoli w śnieg. Ktoś musiał wiedzieć, że Nowak wróci tego wieczoru wcześniej. Ktoś, kto znał jego zwyczaje
          lepiej niż on sam.
        </Text>
        <Text style={{ fontFamily: 'serif', fontSize: 17, lineHeight: 27, color: '#2E2618' }}>
          — Sprawdź jeszcze raz listę gości — powiedział cicho. — I tym razem nie pomijaj nikogo.
        </Text>
        <Text style={{ fontFamily: 'serif', fontSize: 12, color: '#7A6A4F', textAlign: 'center' }}>s. 143 z 388</Text>
      </View>
    </Page>
  );
}

const screens: Record<ScreenKind, () => ReactNode> = {
  shopping: Shopping,
  chess: Chess,
  news: News,
  maps: Maps,
  reading: Reading,
  sudoku: Sudoku,
  recipe: Recipe,
};

const m = StyleSheet.create({
  status: { height: 52, backgroundColor: '#000', marginBottom: 8 },
  search: { height: 42, borderRadius: 21, backgroundColor: '#fff', justifyContent: 'center', paddingHorizontal: 16, borderWidth: 1, borderColor: '#E3E3E8' },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, borderWidth: 1, borderColor: '#DDD', backgroundColor: '#fff' },
  card: { width: '47.5%', backgroundColor: '#fff', borderRadius: 12, padding: 8, gap: 3 },
  cardImg: { height: 110, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  cardName: { fontSize: 13, color: '#222', fontWeight: '600' },
  cardPrice: { fontSize: 15, color: '#111', fontWeight: '800' },
  player: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: { width: 30, height: 30, borderRadius: 6 },
  playerName: { color: '#fff', fontWeight: '600', flex: 1 },
  clock: { color: '#fff', backgroundColor: '#262421', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 4, fontWeight: '700', fontSize: 18 },
  pin: { position: 'absolute', width: 22, height: 22, borderRadius: 11, backgroundColor: '#EA4335', borderWidth: 3, borderColor: '#fff' },
});
