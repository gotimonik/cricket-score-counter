package com.cricketscorecounter.mobile;

import android.media.MediaCodec;
import android.media.MediaFormat;
import android.media.MediaMuxer;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.pedro.common.AudioCodec;
import com.pedro.common.VideoCodec;
import com.pedro.library.base.recording.RecordController;

import java.io.File;
import java.io.FileDescriptor;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;

/**
 * The last seconds of the live video, for an instant replay.
 *
 * The streaming library hands every finished piece of video to its record
 * controller; this one records nothing, it keeps the newest pieces in memory
 * (about 5 MB) and writes them to a file, slowed down, when a replay is asked
 * for. No second encoder, so hardly any extra heat.
 */
final class ReplayBuffer implements RecordController {
    /** A replay starts at a key frame (one every 2 seconds), so keep a little more. */
    private static final long KEEP_US = 12_500_000;
    private static final long REPLAY_US = 10_000_000;
    private static final long MIN_US = 2_500_000;
    /** 1 = normal speed. */
    private static final double SPEED = 0.7;

    private static final class Piece {
        final byte[] data;
        final long timeUs;
        final boolean key;

        Piece(byte[] data, long timeUs, boolean key) {
            this.data = data;
            this.timeUs = timeUs;
            this.key = key;
        }
    }

    private final ArrayDeque<Piece> pieces = new ArrayDeque<>();
    private MediaFormat format;
    private boolean paused;
    private VideoCodec videoCodec = VideoCodec.H264;
    private AudioCodec audioCodec = AudioCodec.AAC;

    /** Paused while a replay is on screen: a replay is never part of the next one. */
    synchronized void setPaused(boolean on) {
        paused = on;
        pieces.clear();
    }

    /** Is there enough to show? */
    synchronized boolean isReady() {
        return format != null && !pieces.isEmpty() && pieces.getLast().timeUs - pieces.getFirst().timeUs >= MIN_US;
    }

    /** Writes the last seconds as a slowed-down MP4. Blocks. */
    void write(File file) throws IOException {
        List<Piece> clip = new ArrayList<>();
        MediaFormat videoFormat;
        synchronized (this) {
            if (!isReady()) throw new IOException("Nothing to replay yet");
            videoFormat = format;
            long from = pieces.getLast().timeUs - REPLAY_US;
            for (Piece piece : pieces) {
                // From the last key frame at or before the wanted start.
                if (piece.key && piece.timeUs <= from) clip.clear();
                if (piece.key || !clip.isEmpty()) clip.add(piece);
            }
        }
        if (clip.isEmpty()) throw new IOException("No key frame");
        MediaMuxer muxer = new MediaMuxer(file.getAbsolutePath(), MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
        try {
            int track = muxer.addTrack(videoFormat);
            muxer.start();
            long start = clip.get(0).timeUs;
            long last = -1;
            MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
            for (Piece piece : clip) {
                // Times must go up, also if the encoder repeats one.
                long time = Math.max((long) ((piece.timeUs - start) / SPEED), last + 1);
                last = time;
                info.set(0, piece.data.length, time, piece.key ? MediaCodec.BUFFER_FLAG_KEY_FRAME : 0);
                muxer.writeSampleData(track, ByteBuffer.wrap(piece.data), info);
            }
            muxer.stop();
        } catch (RuntimeException e) {
            // MediaMuxer's own errors.
            throw new IOException(e);
        } finally {
            muxer.release();
        }
    }

    // ---- From the library (on its encoder thread) --------------------------

    @Override
    public synchronized void recordVideo(@NonNull ByteBuffer buffer, @NonNull MediaCodec.BufferInfo info) {
        if (paused || info.size <= 0 || (info.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) != 0) return;
        boolean key = (info.flags & MediaCodec.BUFFER_FLAG_KEY_FRAME) != 0;
        if (pieces.isEmpty() && !key) return;
        // The stream was started again: its clock starts again too.
        if (!pieces.isEmpty() && info.presentationTimeUs < pieces.getLast().timeUs) {
            pieces.clear();
            if (!key) return;
        }
        // A copy with its own position: the library sends the same buffer on.
        ByteBuffer source = buffer.duplicate();
        source.limit(info.offset + info.size);
        source.position(info.offset);
        byte[] data = new byte[info.size];
        source.get(data);
        pieces.addLast(new Piece(data, info.presentationTimeUs, key));
        while (info.presentationTimeUs - pieces.getFirst().timeUs > KEEP_US) pieces.removeFirst();
    }

    @Override
    public synchronized void setVideoFormat(@NonNull MediaFormat videoFormat) {
        format = videoFormat;
        pieces.clear();
    }

    @Override
    public synchronized void resetFormats() {
        format = null;
        pieces.clear();
    }

    @Override
    public void recordAudio(@NonNull ByteBuffer buffer, @NonNull MediaCodec.BufferInfo info) {}

    @Override
    public void setAudioFormat(@NonNull MediaFormat audioFormat) {}

    // Never "recording": the library must start and stop the camera and the
    // encoders with the stream alone.

    @Override
    public void startRecord(@NonNull String path, @Nullable Listener listener, @NonNull RecordTracks tracks) {}

    @Override
    public void startRecord(@NonNull FileDescriptor fd, @Nullable Listener listener, @NonNull RecordTracks tracks) {}

    @Override
    public void stopRecord() {}

    @Override
    public void pauseRecord() {}

    @Override
    public void resumeRecord() {}

    @Override
    public boolean isRunning() {
        return false;
    }

    @Override
    public boolean isRecording() {
        return false;
    }

    @NonNull
    @Override
    public Status getStatus() {
        return Status.STOPPED;
    }

    @Override
    public void setRequestKeyFrame(@Nullable RequestKeyFrame requestKeyFrame) {}

    @Override
    public void updateInfo(@NonNull VideoCodec video, @NonNull AudioCodec audio) {
        videoCodec = video;
        audioCodec = audio;
    }

    @Override
    public void setVideoCodec(@NonNull VideoCodec codec) {
        videoCodec = codec;
    }

    @Override
    public void setAudioCodec(@NonNull AudioCodec codec) {
        audioCodec = codec;
    }

    @NonNull
    @Override
    public VideoCodec getVideoCodec() {
        return videoCodec;
    }

    @NonNull
    @Override
    public AudioCodec getAudioCodec() {
        return audioCodec;
    }
}
