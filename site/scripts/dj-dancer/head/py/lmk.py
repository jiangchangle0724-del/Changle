"""MediaPipe's 478 face points on a picture (runs here, nothing sent anywhere)."""
import sys, numpy as np, cv2, mediapipe as mp
sys.path.insert(0,__file__.rsplit('/',1)[0])
from kit import R
from mediapipe.tasks import python as mpp
from mediapipe.tasks.python import vision
_d=None
def det():
    global _d
    if _d is None:
        _d=vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(base_options=mpp.BaseOptions(model_asset_path=str(R/'face_landmarker.task')),num_faces=1,min_face_detection_confidence=.2,min_face_presence_confidence=.2,output_face_blendshapes=True))
    return _d
def points(rgb):
    r=det().detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=np.ascontiguousarray(rgb)))
    if not r.face_landmarks: return None
    h,w=rgb.shape[:2]
    return np.array([[p.x*w,p.y*h,p.z*w] for p in r.face_landmarks[0]],np.float64)
