set -eu
main="${1:-../v5/Meniscus-v5.mp4}"
music="${2:-../v5/Meniscus.wav}"
ffmpeg -v error -y -i "$main" -map 0:v -c:v copy -an original.mp4
printf "file 'original.mp4'\nduration 19.2\nfile 'replay.mp4'\n" > clips.txt
ffmpeg -v error -y -f concat -safe 0 -i clips.txt -stream_loop 1 -i "$music" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -metadata title="Meniscus · Математика воды" -movflags +faststart Meniscus-Math.mp4
