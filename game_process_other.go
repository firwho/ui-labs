//go:build !windows

package main

import (
	"errors"
	"os/exec"
	"path/filepath"
	"strings"
)

func ensureGameClosed() error {
	output, err := exec.Command("ps", "-A", "-o", "comm=").Output()
	if err != nil {
		return errors.New("Не удалось проверить, закрыт ли WoW")
	}
	for _, line := range strings.Split(string(output), "\n") {
		switch strings.ToLower(filepath.Base(strings.TrimSpace(line))) {
		case "wow.exe", "wowclassic.exe", "wowclassicb.exe", "wow-64.exe", "wowt.exe", "world of warcraft", "world of warcraft classic":
			return errors.New("Закройте World of Warcraft перед установкой UI")
		}
	}
	return nil
}
