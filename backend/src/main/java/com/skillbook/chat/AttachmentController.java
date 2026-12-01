package com.skillbook.chat;
import com.skillbook.common.ApiResponse;
import com.skillbook.realtime.UserEvent;
import com.skillbook.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.http.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.context.ApplicationEventPublisher;
import javax.imageio.ImageIO;
import java.io.*;
import java.security.Principal;
import java.util.*;

@RestController @RequiredArgsConstructor @PreAuthorize("hasAnyRole('STUDENT','TUTOR')")
class AttachmentController {
    private final MessageAttachmentRepository attachments;
    private final DirectRepository messages;
    private final InteractionPolicy policy;
    private final ApplicationEventPublisher events;
    @PostMapping("/inbox/{peer}/attachments") @Transactional
    public ApiResponse<DirectMessage> upload(Principal p,@PathVariable UUID peer,@RequestParam MultipartFile image) throws IOException {
        var me=policy.user(p.getName()).getId();policy.allow(me,peer);
        if(image.isEmpty()||image.getSize()>1_000_000) throw new IllegalArgumentException("Choose a PNG or JPEG under 1 MB");
        byte[] normalized;
        try(var input=ImageIO.createImageInputStream(image.getInputStream())) {
            var readers=ImageIO.getImageReaders(input);
            if(!readers.hasNext()) throw new IllegalArgumentException("Choose a PNG or JPEG image");
            var reader=readers.next();
            try {
                reader.setInput(input);
                if(!List.of("png","jpeg").contains(reader.getFormatName().toLowerCase())||reader.getWidth(0)>2000||reader.getHeight(0)>2000)
                    throw new IllegalArgumentException("Images must be PNG/JPEG, up to 2000 × 2000");
                var output=new ByteArrayOutputStream();ImageIO.write(reader.read(0),"png",output);normalized=output.toByteArray();
                if(normalized.length>4_000_000) throw new IllegalArgumentException("Image is too large");
            } finally {reader.dispose();}
        }
        var attachment=new MessageAttachment();attachment.setSenderId(me);attachment.setRecipientId(peer);attachment.setContent(normalized);
        attachments.saveAndFlush(attachment);
        var message=new DirectMessage(me,peer,"Shared an image");message.setAttachmentId(attachment.getId());messages.saveAndFlush(message);
        events.publishEvent(new UserEvent(me,"message",Map.of("peer",peer)));
        events.publishEvent(new UserEvent(peer,"message",Map.of("peer",me)));
        return ApiResponse.ok(message);
    }
    @GetMapping("/attachments/{id}") @Transactional(readOnly=true)
    public ResponseEntity<byte[]> download(Principal p,@PathVariable UUID id) {
        var me=policy.user(p.getName()).getId();
        var a=attachments.findById(id).filter(v->v.getSenderId().equals(me)||v.getRecipientId().equals(me))
                .orElseThrow(()->new ResourceNotFoundException("Attachment not found"));
        policy.allow(me,a.getSenderId().equals(me)?a.getRecipientId():a.getSenderId());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.IMAGE_PNG)
                .header("X-Content-Type-Options","nosniff").body(a.getContent());
    }
}
