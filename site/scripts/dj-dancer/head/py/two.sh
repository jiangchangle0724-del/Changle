# drawn at half as much again and brought down (a TV has its own smoothing)
cd /home/claude/head/py && bash run.sh /tmp/big.png "$2" ${3:-1200} ${4:-1600} 20 && python3 -c "
from PIL import Image
i=Image.open('/tmp/big.png'); i.resize((i.width*2//3,i.height*2//3),Image.LANCZOS).save('$1',quality=93)"
