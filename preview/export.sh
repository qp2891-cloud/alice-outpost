#!/bin/sh\ncd "$(dirname "$0")"\nset -eu
node export.cjs run
ffmpeg -loglevel error -y -f rawvideo -video_size 1280x720 -pix_fmt rgba -framerate 24 -i anim14.rgba -an -c:v libx264 -crf 16 -preset veryfast -threads 3 -pix_fmt yuv420p -movflags +faststart ALICE_v1.4_Motion.mp4
ffprobe -v error -show_entries stream=width,height,duration,nb_frames,codec_name -of csv ALICE_v1.4_Motion.mp4
ffmpeg -loglevel error -i ALICE_v1.4_Motion.mp4 -vf 'select=eq(n\,10)+eq(n\,126)+eq(n\,240)+eq(n\,302),scale=500:-1,tile=2x2' -frames:v 1 -y mont14.jpg
