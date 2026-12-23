"""Where things are: this folder's work (BODY_WORK, its web/ gets the results), the head's work (HEAD_WORK) and its scripts, MakeHuman's
public-domain files (MPFB, a clone of makehumancommunity/mpfb2), the site's folder."""
import os
from pathlib import Path
HERE=Path(__file__).resolve().parent
BODY=Path(os.environ.get('BODY_WORK') or HERE); HEAD=Path(os.environ.get('HEAD_WORK') or '/home/claude/head'); HEADPY=HERE.parent/'head/py' if (HERE.parent/'head/py').exists() else HEAD/'py'
MPFB=os.environ.get('MPFB') or '/home/claude/assets/mpfb2'; SITE=Path(os.environ.get('SITE') or (HERE.parents[2] if (HERE.parents[2]/'package.json').exists() else '/home/claude/wt-her/site')); (BODY/'web').mkdir(exist_ok=True)
