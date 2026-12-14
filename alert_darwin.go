package main

import "os/exec"

func showPortError() {
	exec.Command("osascript", "-e", `display alert "本机端口 18786 正被占用，请稍后重试。"`).Run()
}
