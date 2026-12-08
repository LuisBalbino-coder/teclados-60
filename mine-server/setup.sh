#!/data/data/com.termux/files/usr/bin/bash
# Minecraft Paper 26.3 (build 273) - setup unico para Termux (Android, arm64)
# Cole este arquivo inteiro no Termux e de Enter.
set -e

echo "==> 1/6 atualizando pacotes do Termux"
pkg update -y -o Dpkg::Options::="--force-confnew" >/dev/null 2>&1 || true
pkg install -y openjdk-25 curl >/dev/null
echo "==> Java instalado: $(java -version 2>&1 | head -1)"

echo "==> 2/6 baixando Paper 26.3 (build 273)"
mkdir -p ~/mine && cd ~/mine
curl -fL --retry 3 -o paper.jar "https://fill-data.papermc.io/v1/objects/2279e4e07120679c8847eee24565b37494b8189b7fd9f33767a3757f2f041364/paper-26.3-273.jar"
s=$(sha256sum paper.jar | cut -d' ' -f1)
[ "$s" = "2279e4e07120679c8847eee24565b37494b8189b7fd9f33767a3757f2f041364" ] && echo "    checksum ok" || echo "    AVISO: checksum diferente ($s)"

echo "==> 3/6 aceitando a EULA"
echo "eula=true" > eula.txt

echo "==> 4/6 criando server.properties"
cat > server.properties <<'EOF'
motd=Server do Infinix
max-players=5
online-mode=true
view-distance=5
simulation-distance=4
network-compression-threshold=256
sync-chunk-writes=false
spawn-protection=0
enable-command-block=true
EOF

echo "==> 5/6 criando start.sh"
cat > start.sh <<'EOF'
#!/data/data/com.termux/files/usr/bin/bash
cd ~/mine
termux-wake-lock
java -Xms512M -Xmx1400M \
  -XX:+UseG1GC -XX:+ParallelRefProcEnabled -XX:MaxGCPauseMillis=200 \
  -XX:+UnlockExperimentalVMOptions -XX:+DisableExplicitGC \
  -XX:G1NewSizePercent=20 -XX:G1MaxNewSizePercent=40 -XX:G1HeapRegionSize=8M \
  -XX:G1ReservePercent=15 -XX:G1HeapWastePercent=5 -XX:G1MixedGCCountTarget=4 \
  -XX:InitiatingHeapOccupancyPercent=15 -XX:G1MixedGCLiveThresholdPercent=90 \
  -XX:G1RSetUpdatingPauseTimePercent=5 -XX:SurvivorRatio=32 -XX:MaxTenuringThreshold=1 \
  -jar paper.jar --nogui
EOF
chmod +x start.sh

echo "==> 6/6 subindo o servidor (primeira vez gera o mundo: 1 a 3 min)"
echo "    IP do celular: Ajustes > Sobre o telefone > Status"
bash start.sh