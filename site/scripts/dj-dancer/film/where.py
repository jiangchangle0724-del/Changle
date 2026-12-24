"""Where the films are made: WORK (FILM_WORK, by default ~/dj-film), the site, her pictures, the local site's address (FILM_PAGE)."""
import os, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent; SITE = HERE.parents[2]; WORK = Path(os.environ.get('FILM_WORK') or Path.home()/'dj-film'); WORK.mkdir(parents=True, exist_ok=True)
FIG = SITE/'public/models/dancer/fig'; OUT = SITE/'public/models/dancer/film'; PAGE = os.environ.get('FILM_PAGE') or 'http://127.0.0.1:5173'
sys.path[:0] = [str(HERE), str(HERE.parent/'body'), str(HERE.parent/'body/hair')]
