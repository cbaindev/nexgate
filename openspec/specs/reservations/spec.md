# reservations Specification

## Purpose
Reservas de espacios comunes (D-43 y D-44): un integrante de una ocupación pide un espacio que requiere reserva para una franja, el administrador la aprueba o la rechaza, y solo una reserva aprobada da acceso al espacio durante su franja, a sus autorizados y, según el alcance del espacio, a la ocupación.

## Requirements

### Requirement: Reservation requests
The system SHALL let callers with permission to manage access request, for a group of a site, a reservation of a space of the same site that requires reservation, with the member who asks and a start and end of at most 24 hours, and SHALL keep every new reservation pending.

#### Scenario: Request a reservation
- **WHEN** an administrator requests the party room for the García group from 20:00 to 23:00, asked by its holder
- **THEN** the system responds with HTTP 201 and a pending reservation

#### Scenario: Space without reservation
- **WHEN** a caller requests a reservation of a space that does not require reservation
- **THEN** the system responds with HTTP 400

#### Scenario: Asked by someone outside the group
- **WHEN** a caller requests a reservation asked by a subject who is not a current member of the group
- **THEN** the system responds with HTTP 400

### Requirement: Approval by the administrator
The system SHALL let callers with permission to manage access approve or reject a pending reservation, with a note when rejecting, SHALL NOT approve a reservation that overlaps an approved reservation of the same space, and SHALL let a pending or approved reservation be cancelled. Rejected and cancelled reservations SHALL NOT change anymore.

#### Scenario: Approve
- **WHEN** an administrator approves a pending reservation that overlaps no approved one
- **THEN** the reservation is approved, with who decided and when

#### Scenario: Overlap
- **WHEN** an administrator approves a reservation that overlaps an approved reservation of the same space
- **THEN** the system responds with HTTP 409 and a stable error code, and the reservation stays pending

#### Scenario: Reject with a note
- **WHEN** an administrator rejects a pending reservation with a note
- **THEN** the reservation is rejected with that note and gives no access

#### Scenario: Invalid transition
- **WHEN** a caller approves a cancelled reservation or cancels a rejected one
- **THEN** the system responds with HTTP 409 and nothing changes

### Requirement: Access given by a reservation
The system SHALL give, while a reservation is approved, an allow grant with the origin `reservation` to its space, valid only from its start to its end, to every person authorized in the reservation and, when the space requires reservation for everyone, also to every current member of the group that reserved; and SHALL remove those grants when the reservation is rejected, cancelled or a person is removed from it.

#### Scenario: Authorized guest during the reservation
- **WHEN** a guest is authorized in an approved reservation of the party room from 20:00 to 23:00
- **THEN** the guest is allowed at the door of the party room at 21:00 and denied at 23:30

#### Scenario: Pending reservation gives no access
- **WHEN** a guest is authorized in a pending reservation
- **THEN** the guest has no grant from that reservation

#### Scenario: Members with scope everyone
- **WHEN** a reservation of a space that requires reservation for everyone is approved
- **THEN** the current members of the group get a grant with the origin `reservation` for that period

#### Scenario: Cancelling removes the access
- **WHEN** an approved reservation is cancelled
- **THEN** its grants no longer exist and no longer open any access point
