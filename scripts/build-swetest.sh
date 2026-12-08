#!/bin/sh
set -eu
cd "$(dirname "$0")/.."

revision=06678c788c5e944fae05c808113d55b88ece3733
base="https://raw.githubusercontent.com/aloistr/swisseph/$revision"
destination=data/swetest
if [ -e "$destination" ]; then
  printf 'The existing %s was kept. Set TOVENZA_SWETEST to the executable you want.\n' "$destination"
  exit 0
fi
umask 077
mkdir -p data
staging=$(mktemp -d data/swetest-build.XXXXXXXX)
trap 'rm -rf "$staging"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
for file in Makefile swetest.c swedate.c swehouse.c swejpl.c swemmoon.c swemplan.c sweph.c swephlib.c swecl.c swehel.c \
  swejpl.h sweodef.h swephexp.h swedll.h sweph.h swephlib.h swehouse.h swemptab.h swenut2000a.h LICENSE
do
  curl --proto '=https' --tlsv1.2 -fsSL --max-time 60 "$base/$file" -o "$staging/$file"
done
make -C "$staging" -j4 swetest
ln "$staging/swetest" "$destination"
printf 'Built %s from Swiss Ephemeris v2.10.04. Set TOVENZA_SWETEST=%s to run its startup reference check.\n' "$destination" "$destination"
