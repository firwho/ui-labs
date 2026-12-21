//go:build windows

package main

import (
	"errors"
	"golang.org/x/sys/windows"
	"strings"
	"unsafe"
)

func ensureGameClosed() error {
	snapshot, err := windows.CreateToolhelp32Snapshot(windows.TH32CS_SNAPPROCESS, 0)
	if err != nil {
		return errors.New("Не удалось проверить, закрыт ли WoW")
	}
	defer windows.CloseHandle(snapshot)
	entry := windows.ProcessEntry32{Size: uint32(unsafe.Sizeof(windows.ProcessEntry32{}))}
	err = windows.Process32First(snapshot, &entry)
	for err == nil {
		name := strings.ToLower(windows.UTF16ToString(entry.ExeFile[:]))
		switch name {
		case "wow.exe", "wowclassic.exe", "wowclassicb.exe", "wow-64.exe", "wowt.exe":
			return errors.New("Закройте World of Warcraft перед установкой UI")
		}
		err = windows.Process32Next(snapshot, &entry)
	}
	if !errors.Is(err, windows.ERROR_NO_MORE_FILES) {
		return errors.New("Не удалось проверить процессы WoW")
	}
	return nil
}
