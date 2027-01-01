import { useCallback, useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, type Href } from "expo-router";
import { MapSelector } from "@/components";
import { useSafeBack } from "@/hooks";
import {
  DEFAULT_UDP_PORT,
  getHotspotIpHint,
  getLocalIpAddress,
  isUdpAvailable,
  multiplayerSession,
  type DiscoveredRoom,
  type NetworkPlayerInfo,
} from "@/multiplayer";
import { getLevelFromXp, useGameStore } from "@/store";
import { styles } from "@/styles/multiplayer.style";

type TabMode = "host" | "join";

export default function MultiplayerScreen() {
  const playerName = useGameStore((s) => s.playerName);
  const playerColor = useGameStore((s) => s.playerColor);
  const selectedCharacterId = useGameStore((s) => s.selectedCharacterId);
  const selectedMapId = useGameStore((s) => s.selectedMapId);
  const setSelectedMapId = useGameStore((s) => s.setSelectedMapId);
  const xp = useGameStore((s) => s.xp);

  const [tab, setTab] = useState<TabMode>("host");
  const [udpReady] = useState<boolean>(() => isUdpAvailable());
  const [localIp, setLocalIp] = useState<string | null>(null);
  const [manualIp, setManualIp] = useState<string>("");
  const [rooms, setRooms] = useState<DiscoveredRoom[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [isHosting, setIsHosting] = useState(multiplayerSession.role === "host");
  const [isJoined, setIsJoined] = useState(multiplayerSession.role === "client");
  const [players, setPlayers] = useState<NetworkPlayerInfo[]>(
    multiplayerSession.players
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const hotspotHint = getHotspotIpHint();

  useEffect(() => {
    let active = true;
    getLocalIpAddress().then((ip) => {
      if (active) setLocalIp(ip);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unsubLobby = multiplayerSession.onLobbyChange(() => {
      setPlayers([...multiplayerSession.players]);
      setIsHosting(multiplayerSession.role === "host");
      setIsJoined(multiplayerSession.role === "client");
    });

    const unsubStart = multiplayerSession.onMatchStart(() => {
      router.push("/game?mode=mp" as Href);
    });

    return () => {
      unsubLobby();
      unsubStart();
    };
  }, []);

  const safeBack = useSafeBack();

  const handleBack = useCallback(() => {
    multiplayerSession.stopDiscovery();
    safeBack();
  }, [safeBack]);

  const handleStartHosting = useCallback(async () => {
    setErrorMsg(null);
    try {
      await multiplayerSession.startHost({
        name: playerName,
        color: playerColor,
        characterId: selectedCharacterId,
        port: DEFAULT_UDP_PORT,
      });
      setIsHosting(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not start UDP host."
      );
    }
  }, [playerColor, playerName, selectedCharacterId]);

  const handleStopSession = useCallback(() => {
    setErrorMsg(null);
    multiplayerSession.stop();
  }, []);

  const handleStartMatch = useCallback(() => {
    if (multiplayerSession.players.length < 2) {
      return;
    }
    multiplayerSession.startMatch({ mapId: selectedMapId });
  }, [selectedMapId]);

  const handleScanRooms = useCallback(async () => {
    setErrorMsg(null);
    setRooms([]);
    setIsScanning(true);
    try {
      await multiplayerSession.discoverRooms((room) => {
        setRooms((prev) => {
          const next = prev.filter((r) => r.id !== room.id);
          return [...next, room];
        });
      });
      setTimeout(() => setIsScanning(false), 7000);
    } catch (err) {
      setIsScanning(false);
      setErrorMsg(err instanceof Error ? err.message : "UDP scan failed.");
    }
  }, []);

  const handleJoinAddress = useCallback(
    async (rawAddress: string, defaultPort = DEFAULT_UDP_PORT) => {
      const cleaned = rawAddress.trim();
      if (!cleaned) {
        setErrorMsg("Enter the host IP address first.");
        return;
      }
      let host = cleaned;
      let port = defaultPort;
      if (cleaned.includes(":")) {
        const [ipPart, portPart] = cleaned.split(":");
        host = ipPart.trim();
        const parsedPort = Number(portPart?.trim());
        if (!host || !Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
          setErrorMsg("Invalid address. Use IP or IP:PORT (e.g. 192.168.1.50:41234).");
          return;
        }
        port = parsedPort;
      }
      setErrorMsg(null);
      try {
        await multiplayerSession.joinHost({
          address: host,
          port,
          name: playerName,
          color: playerColor,
          characterId: selectedCharacterId,
        });
        setIsJoined(true);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Could not connect to host."
        );
      }
    },
    [playerColor, playerName, selectedCharacterId]
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Pressable
            onPress={handleBack}
            accessibilityLabel="Go back"
            style={styles.backButton}
          >
            <Text style={styles.backGlyph}>‹</Text>
          </Pressable>
          <Text style={styles.headerTitle}>Local Hotspot</Text>
          <View style={styles.transportBadge}>
            <Text style={styles.transportBadgeText}>UDP</Text>
          </View>
        </View>

        {!udpReady ? (
          <View style={styles.warningCard}>
            <Text style={styles.warningTitle}>Development Build Required</Text>
            <Text style={styles.warningText}>
              Expo Go does not include native UDP sockets. Install{" "}
              react-native-udp and run a development build to host or join on
              a hotspot. Internet relay mode can plug into the same session
              later.
            </Text>
          </View>
        ) : null}

        <View style={styles.tabsRow}>
          <Pressable
            onPress={() => setTab("host")}
            style={[
              styles.tabButton,
              tab === "host" && styles.tabButtonActive,
            ]}
          >
            <Text
              style={[
                styles.tabText,
                tab === "host" && styles.tabTextActive,
              ]}
            >
              Host Game
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setTab("join")}
            style={[
              styles.tabButton,
              tab === "join" && styles.tabButtonActive,
            ]}
          >
            <Text
              style={[
                styles.tabText,
                tab === "join" && styles.tabTextActive,
              ]}
            >
              Join Game
            </Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {tab === "host" ? (
            <>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>1. Turn on your Hotspot</Text>
                <Text style={styles.cardSub}>
                  Friends connect to the same hotspot or Wi-Fi. Movement uses
                  low-latency UDP; captures and lobby sync use ACK retries.
                </Text>

                <View style={styles.ipBox}>
                  <Text style={styles.ipLabel}>Host Address</Text>
                  <Text style={styles.ipValue}>
                    {(localIp ?? hotspotHint)}:{DEFAULT_UDP_PORT}
                  </Text>
                </View>

                {!isHosting ? (
                  <Pressable
                    onPress={handleStartHosting}
                    disabled={!udpReady}
                    style={[
                      styles.primaryButton,
                      !udpReady && styles.primaryButtonDisabled,
                    ]}
                  >
                    <Text style={styles.primaryButtonText}>
                      OPEN HOTSPOT LOBBY
                    </Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={handleStopSession}
                    style={styles.secondaryButton}
                  >
                    <Text style={styles.secondaryButtonText}>Close Lobby</Text>
                  </Pressable>
                )}
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  Players ({players.length} / 4)
                </Text>
                {players.length === 0 ? (
                  <Text style={styles.emptyText}>
                    Open the lobby to accept friends on your hotspot.
                  </Text>
                ) : (
                  players.map((p) => (
                    <View key={p.clientId} style={styles.playerRow}>
                      <View
                        style={[
                          styles.playerDot,
                          { backgroundColor: p.color },
                        ]}
                      />
                      <Text style={styles.playerName}>{p.name}</Text>
                      <View style={styles.rolePill}>
                        <Text style={styles.rolePillText}>
                          {p.isHost ? "HOST" : "READY"}
                        </Text>
                      </View>
                    </View>
                  ))
                )}

                {isHosting ? (
                  <MapSelector
                    selectedMapId={selectedMapId}
                    playerLevel={getLevelFromXp(xp)}
                    onSelectMap={setSelectedMapId}
                  />
                ) : null}

                {isHosting ? (
                  <>
                    {players.length === 3 ? (
                      <Text style={styles.cardSub}>
                        Odd count (3 players) — 1 Bot will auto-fill to make it
                        a 4-player match.
                      </Text>
                    ) : null}
                    <Pressable
                      onPress={handleStartMatch}
                      disabled={players.length < 2}
                      style={[
                        styles.primaryButton,
                        players.length < 2 && styles.primaryButtonDisabled,
                      ]}
                    >
                      <Text style={styles.primaryButtonText}>
                        {players.length < 2
                          ? "WAITING FOR 2ND PLAYER..."
                          : players.length === 3
                            ? "▶ START MATCH (3 + 1 BOT)"
                            : `▶ START MATCH (${players.length}P)`}
                      </Text>
                    </Pressable>
                  </>
                ) : null}
              </View>
            </>
          ) : (
            <>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Discover Rooms on Hotspot</Text>
                <Text style={styles.cardSub}>
                  Scans UDP broadcast port {DEFAULT_UDP_PORT} for active hosts.
                </Text>

                <Pressable
                  onPress={handleScanRooms}
                  disabled={!udpReady || isScanning}
                  style={[
                    styles.secondaryButton,
                    (!udpReady || isScanning) && styles.smallActionBtnDisabled,
                  ]}
                >
                  <Text style={styles.secondaryButtonText}>
                    {isScanning ? "Scanning..." : "Scan Nearby Games"}
                  </Text>
                </Pressable>

                {rooms.length === 0 ? (
                  <Text style={styles.emptyText}>
                    {isScanning
                      ? "Listening for UDP broadcasts..."
                      : "No rooms found yet. Tap Scan or enter host IP below."}
                  </Text>
                ) : (
                  rooms.map((room) => (
                    <Pressable
                      key={room.id}
                      onPress={() => handleJoinAddress(room.address, room.port)}
                      style={styles.roomRow}
                    >
                      <View>
                        <Text style={styles.roomTitle}>{room.roomName}</Text>
                        <Text style={styles.roomMeta}>
                          {room.address}:{room.port} • {room.playerCount}/
                          {room.maxPlayers}
                        </Text>
                      </View>
                      <View style={styles.joinPill}>
                        <Text style={styles.joinPillText}>JOIN</Text>
                      </View>
                    </Pressable>
                  ))
                )}
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>Manual IP Fallback</Text>
                <Text style={styles.cardSub}>
                  Useful if a hotspot blocks UDP broadcast packets. Typical host
                  IP: {hotspotHint}
                </Text>
                <View style={styles.inputRow}>
                  <TextInput
                    style={styles.ipInput}
                    value={manualIp}
                    onChangeText={setManualIp}
                    placeholder={`${hotspotHint} or IP:${DEFAULT_UDP_PORT}`}
                    placeholderTextColor="#64748B"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="default"
                  />
                  <Pressable
                    onPress={() => handleJoinAddress(manualIp)}
                    disabled={!udpReady}
                    style={[
                      styles.smallActionBtn,
                      !udpReady && styles.smallActionBtnDisabled,
                    ]}
                  >
                    <Text style={styles.smallActionText}>Join</Text>
                  </Pressable>
                </View>

                {isJoined ? (
                  <>
                    <Text style={styles.cardSub}>
                      {players.length > 0
                        ? "Connected! Waiting for host to start the match..."
                        : "Sending join request... waiting for host reply."}
                    </Text>
                    {players.map((p) => (
                      <View key={p.clientId} style={styles.playerRow}>
                        <View
                          style={[
                            styles.playerDot,
                            { backgroundColor: p.color },
                          ]}
                        />
                        <Text style={styles.playerName}>{p.name}</Text>
                        <View style={styles.rolePill}>
                          <Text style={styles.rolePillText}>
                            {p.isHost ? "HOST" : "PLAYER"}
                          </Text>
                        </View>
                      </View>
                    ))}
                    <Pressable
                      onPress={handleStopSession}
                      style={styles.secondaryButton}
                    >
                      <Text style={styles.secondaryButtonText}>Leave Room</Text>
                    </Pressable>
                  </>
                ) : null}
              </View>
            </>
          )}

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
