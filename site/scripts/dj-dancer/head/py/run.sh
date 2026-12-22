cd /home/claude/head/web && bash build.sh && cd ../py && timeout 280 python3 shoot.py "$1" "$2" ${3:-800} ${4:-1066} 2>&1 | grep -v "GPU stall\|404\|^$" | head -${5:-12}
