package main

import (
	"syscall"
	"unsafe"
)

func showPortError() {
	msg, _ := syscall.UTF16PtrFromString("本机端口 18786 正被占用，请关闭占用它的程序后重试。")
	title, _ := syscall.UTF16PtrFromString("SIELE Classroom")
	syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(msg)), uintptr(unsafe.Pointer(title)), 0x30)
}
