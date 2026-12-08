# Bundled USB-Serial Drivers

Place the verified vendor INF/driver packages here before packaging Bare-IDE (`M6` / `M8`):

- `CH341SER.INF` (+ `.sys` / `.cat`) — WCH CH340 / CH341 (`VID_1A86&PID_7523`)
- `silabser.inf` (+ `.sys` / `.cat`) — Silicon Labs CP210x (`VID_10C4&PID_EA60`)
- `ftdibus.inf` / `ftdiport.inf` (+ `.sys` / `.cat`) — FTDI (`VID_0403&PID_6001`)

> Note: Check each vendor's redistribution license before bundling into the public installer.
> `fastbuild check-drivers --install --drivers-dir ./drivers` invokes `pnputil /add-driver <inf> /install` only for detected devices that lack a working Windows serial port driver.
