package com.danysocial.app;

import android.content.Context;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "AudioRoute")
public class AudioRoutePlugin extends Plugin {
    @PluginMethod
    public void setSpeakerphone(PluginCall call) {
        boolean enabled = call.getBoolean("enabled", false);
        AudioManager audio = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        if (audio == null) {
            call.reject("Audio routing is unavailable on this device.");
            return;
        }
        try {
            audio.setMode(AudioManager.MODE_IN_COMMUNICATION);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                int wantedType = enabled ? AudioDeviceInfo.TYPE_BUILTIN_SPEAKER : AudioDeviceInfo.TYPE_BUILTIN_EARPIECE;
                AudioDeviceInfo target = null;
                for (AudioDeviceInfo device : audio.getAvailableCommunicationDevices()) {
                    if (device.getType() == wantedType) { target = device; break; }
                }
                if (target == null || !audio.setCommunicationDevice(target)) {
                    call.reject(enabled ? "Speaker route is unavailable." : "Earpiece route is unavailable.");
                    return;
                }
            } else {
                audio.setSpeakerphoneOn(enabled);
            }
            JSObject result = new JSObject();
            result.put("supported", true);
            result.put("enabled", enabled);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Could not change the call audio output.", error);
        }
    }

    @PluginMethod
    public void resetAudioRoute(PluginCall call) {
        AudioManager audio = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        try {
            if (audio != null) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) audio.clearCommunicationDevice();
                audio.setSpeakerphoneOn(false);
                audio.setMode(AudioManager.MODE_NORMAL);
            }
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not restore the default audio route.", error);
        }
    }
}