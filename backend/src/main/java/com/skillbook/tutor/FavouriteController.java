package com.skillbook.tutor;
import com.skillbook.common.*;
import com.skillbook.user.UserRepository;
import com.skillbook.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.*;
@RestController @RequestMapping("/favourites") @PreAuthorize("hasRole('STUDENT')") @RequiredArgsConstructor
public class FavouriteController {
    private final FavouriteRepository favourites;
    private final UserRepository users;
    record Saved(UUID tutorId,String name) {}
    private UUID me(Principal p) {return users.findByEmail(p.getName()).orElseThrow().getId();}
    @GetMapping
    public ApiResponse<List<Saved>> list(Principal p) {
        return ApiResponse.ok(favourites.findByStudentIdOrderByCreatedAtDesc(me(p)).stream()
                .map(f->users.findById(f.getTutorId()).filter(u->u.isActive()).map(u->new Saved(u.getId(),u.getName())).orElse(null))
                .filter(Objects::nonNull).toList());
    }
    @PutMapping("/{tutor}") @Transactional
    public ApiResponse<Void> save(Principal p,@PathVariable UUID tutor) {
        var student=me(p); users.lockById(student).orElseThrow();
        users.findById(tutor).filter(u->u.getRole()==Role.TUTOR && u.isActive())
                .orElseThrow(()->new ResourceNotFoundException("Tutor not found"));
        if(!favourites.existsByStudentIdAndTutorId(student,tutor)) favourites.save(new Favourite(student,tutor));
        return ApiResponse.ok(null);
    }
    @DeleteMapping("/{tutor}") @Transactional
    public ApiResponse<Void> remove(Principal p,@PathVariable UUID tutor) {
        favourites.deleteByStudentIdAndTutorId(me(p),tutor);return ApiResponse.ok(null);
    }
}
