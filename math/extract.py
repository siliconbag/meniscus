import json, subprocess, numpy as np
import cv2
stops=[50,156,302,458,605,749,883]
src="../v5/Meniscus-v5.mp4"
for i in stops:
 raw=subprocess.check_output(['ffmpeg','-v','error','-ss',str((i+.001)/60),'-i',src,'-frames:v','1','-vf','scale=in_color_matrix=bt709:in_range=tv:out_range=full','-pix_fmt','rgb24','-f','rawvideo','pipe:1'])
 cv2.imwrite(f'src{i}.png',np.frombuffer(raw,np.uint8).reshape(1080,1920,3)[:,:,::-1])
