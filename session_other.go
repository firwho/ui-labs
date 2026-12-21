//go:build !windows

package main

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"errors"
	"github.com/zalando/go-keyring"
	"os"
)

// Non-Windows builds use Keychain / Secret Service. No plaintext fallback.
func sessionCipher(create bool) (cipher.AEAD, error) {
	encoded, err := keyring.Get("com.firwho.hub", "session-encryption-key")
	if errors.Is(err, keyring.ErrNotFound) && create {
		data := make([]byte, 32)
		if _, err = rand.Read(data); err != nil {
			return nil, err
		}
		encoded = base64.RawStdEncoding.EncodeToString(data)
		err = keyring.Set("com.firwho.hub", "session-encryption-key", encoded)
	}
	if err != nil {
		return nil, errors.New("Не удалось открыть системное хранилище ключей")
	}
	data, err := base64.RawStdEncoding.DecodeString(encoded)
	if err != nil || len(data) != 32 {
		return nil, errors.New("Некорректный ключ сессии")
	}
	block, err := aes.NewCipher(data)
	if err != nil {
		return nil, err
	}
	return cipher.NewGCM(block)
}
func protectSession(data []byte) ([]byte, error) {
	aead, err := sessionCipher(true)
	if err != nil {
		return nil, err
	}
	nonce := make([]byte, aead.NonceSize())
	if _, err = rand.Read(nonce); err != nil {
		return nil, err
	}
	return aead.Seal(append([]byte("FKS1"), nonce...), nonce, data, []byte("FirwhoHub session v1")), nil
}
func unprotectSession(data []byte) ([]byte, error) {
	aead, err := sessionCipher(false)
	if err != nil {
		return nil, err
	}
	if len(data) < 4+aead.NonceSize() || string(data[:4]) != "FKS1" {
		return nil, errors.New("Некорректная сессия")
	}
	return aead.Open(nil, data[4:4+aead.NonceSize()], data[4+aead.NonceSize():], []byte("FirwhoHub session v1"))
}
func replaceSessionFile(from, to string) error { return os.Rename(from, to) }
