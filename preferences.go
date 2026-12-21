package main

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
)

func preferencesPath() (string, error) {
	dir, err := os.UserConfigDir()
	return filepath.Join(dir, "FirwhoHub", "preferences.json"), err
}
func readPreferences() (map[string]any, error) {
	path, err := preferencesPath()
	if err != nil {
		return nil, err
	}
	file, err := os.Open(path)
	if os.IsNotExist(err) {
		return map[string]any{}, nil
	}
	if err != nil {
		return nil, err
	}
	defer file.Close()
	info, err := file.Stat()
	if err != nil || info.Size() > 16384 {
		return nil, errors.New("Invalid preferences file")
	}
	var value map[string]any
	err = json.NewDecoder(file).Decode(&value)
	return value, err
}
func writePreferences(data []byte) error {
	var value map[string]any
	if len(data) > 16384 || json.Unmarshal(data, &value) != nil || value == nil {
		return errors.New("Invalid preferences")
	}
	// Preferences cannot change session credentials, entitlement or installer config.
	for key := range value {
		if key != "theme" && key != "sidebarCollapsed" && key != "language" && key != "animations" && key != "settings" {
			return errors.New("Unknown preference")
		}
	}
	path, err := preferencesPath()
	if err != nil {
		return err
	}
	if err = os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return err
	}
	file, err := os.CreateTemp(filepath.Dir(path), "preferences-*.tmp")
	if err != nil {
		return err
	}
	defer os.Remove(file.Name())
	if _, err = file.Write(data); err != nil {
		file.Close()
		return err
	}
	if err = file.Sync(); err != nil {
		file.Close()
		return err
	}
	if err = file.Close(); err != nil {
		return err
	}
	return replaceSessionFile(file.Name(), path)
}
