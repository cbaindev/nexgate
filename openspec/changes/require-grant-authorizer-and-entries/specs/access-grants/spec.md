## ADDED Requirements

### Requirement: Authorizations
The system SHALL give every allow permission as an authorization with a subject, an authorizer, one or more spaces, one or more entry access points, and an optional schedule, validity and maximum of uses, and SHALL give one allow grant with the origin `authorization` to each of its spaces. Authorizations SHALL be isolated by organization and deleted as a whole, and their grants SHALL NOT be changed through the grant operations.

#### Scenario: Authorize a parking through the car gate
- **WHEN** a caller with permission to manage access creates an authorization for a mechanic, authorized by the tenant of 5B, to parking 1 with the car gate of the site and the gate of the car park as entry points
- **THEN** the system responds with HTTP 201 and the authorization with its subject, authorizer, spaces, entry points, schedule, validity and remaining uses

#### Scenario: Several spaces in one authorization
- **WHEN** a caller creates an authorization authorized by the administration to unit 5B and the party room
- **THEN** the authorization lists both spaces and the subject has one grant with the origin `authorization` to each of them

#### Scenario: Delete an authorization
- **WHEN** a caller deletes an authorization
- **THEN** the system responds with HTTP 204 and its grants no longer exist and no longer open any access point

#### Scenario: Grant of an authorization through the grant operations
- **WHEN** a caller deletes a grant with the origin `authorization` through the grant operations
- **THEN** the system responds with HTTP 400 and the grant is kept

#### Scenario: Invalid authorization
- **WHEN** a caller creates an authorization without spaces, without entry points, with a validity that ends before it starts or with a maximum of uses lower than 1
- **THEN** the system responds with HTTP 400 and a problem details document that lists the invalid fields

#### Scenario: Data outside the site
- **WHEN** a caller creates an authorization whose subject, authorizer, space, access point or schedule belongs to another site, to another organization or does not exist
- **THEN** the system responds with HTTP 400, the same response in all cases, and nothing is created

#### Scenario: Authorization of another organization
- **WHEN** a caller lists or deletes an authorization that belongs to another organization
- **THEN** the system does not list it, responds with HTTP 404 to the deletion, the same response as for one that does not exist, and nothing changes

### Requirement: Authorizer scope
The system SHALL let the administration authorize any space of the site, and SHALL let a member authorize only the spaces occupied by the occupancies of which the member is a current member, the spaces inside them and the common spaces of the site. The system SHALL list, for a site, the administration and every current member of an occupancy with the spaces each can authorize, to callers with permission to manage access.

#### Scenario: Member authorizes an occupied space
- **WHEN** a member of the occupancy of 5B and parking 1 authorizes a subject to parking 1
- **THEN** the authorization is created

#### Scenario: Member authorizes a common space
- **WHEN** that member authorizes a subject to the pool, a common space without reservation
- **THEN** the authorization is created

#### Scenario: Space outside the scope of the member
- **WHEN** that member authorizes a subject to unit 6A, which none of the occupancies of the member occupies, or to the root of the site
- **THEN** the system responds with HTTP 400 with a stable error code and nothing is created

#### Scenario: Administration authorizes any space
- **WHEN** the administration authorizes a cleaning employee to the root of the site
- **THEN** the authorization is created

#### Scenario: Subject that is not a member
- **WHEN** a caller gives as authorizer a subject of the site that is not a current member of any occupancy
- **THEN** the system responds with HTTP 400 and nothing is created

#### Scenario: List of authorizers
- **WHEN** an administrator asks for the authorizers of a site
- **THEN** the system answers the administration and each current member of an occupancy with the spaces that member can authorize

### Requirement: Entry points by segment
The system SHALL divide the access path of a space into segments, one for the space and one for each of its ancestors that has access points giving access to it, each with those access points, and SHALL require that an authorization chooses at least one access point of every segment of the path of every authorized space and only access points of those paths.

#### Scenario: Every segment covered
- **WHEN** an authorization to parking 1, whose path has the segment of the site with the main entrance and the car gate and the segment of the car park with its gate, chooses the car gate and the gate of the car park
- **THEN** the authorization is created

#### Scenario: Segment without a chosen access point
- **WHEN** that authorization chooses only the car gate
- **THEN** the system responds with HTTP 400 with a problem details document that names the segment of the car park

#### Scenario: Access point outside the path
- **WHEN** an authorization to parking 1 chooses the hall door of building A
- **THEN** the system responds with HTTP 400 and nothing is created

#### Scenario: Shared segment
- **WHEN** an authorization to unit 5B and the pool, both reached through the segment of the site, chooses the main entrance once for that segment
- **THEN** the segment of the site counts as covered for both spaces

### Requirement: Authorizations follow the authorizer
The system SHALL keep each grant of an authorization given by a member valid only while that member is a current member of an occupancy that occupies the authorized space or one of its ancestors, or of any occupancy for a common space, SHALL remove the space from the authorization when the member loses it, and SHALL delete the authorization when it has no space left. Authorizations given by the administration SHALL NOT depend on any occupancy.

#### Scenario: The member leaves the occupancy
- **WHEN** the tenant of 5B who authorized a mechanic to parking 1 is removed from the occupancy
- **THEN** the authorization no longer exists and the mechanic is denied at the gate of the car park

#### Scenario: The occupancy stops occupying the space
- **WHEN** the occupancy of the authorizer keeps 5B but stops occupying parking 1, and the authorization covered 5B and parking 1
- **THEN** the authorization keeps 5B and no longer covers parking 1

#### Scenario: Validity of the membership
- **WHEN** the membership of the authorizer is valid until day 20 and the authorization until day 30
- **THEN** the grants of the authorization are valid until day 20

#### Scenario: Administration does not depend on occupancies
- **WHEN** the occupancies of the site change
- **THEN** the authorizations given by the administration do not change

## MODIFIED Requirements

### Requirement: Grants
The system SHALL allow creating manual deny grants in a site of the active organization, each with a subject of the site, a target that is a space or an access point of the site, an optional schedule of the site, an optional validity period, the effect deny and the origin `manual`. The system SHALL reject manual allow grants: every allow permission is given as an authorization. Grants of every origin SHALL be listed, and those with the origin `authorization` SHALL include their authorization and their entry points.

#### Scenario: Create an allow grant to a space
- **WHEN** a caller with permission to manage access creates a grant with the allow effect through the grant operations
- **THEN** the system responds with HTTP 400 with the stable error code `grant_allow_requires_authorization` and nothing is created

#### Scenario: Create a deny grant
- **WHEN** a caller creates a grant with the deny effect for a subject and a target
- **THEN** the system responds with HTTP 201 and the grant with the deny effect

#### Scenario: Target, subject or schedule outside the site
- **WHEN** a caller creates a grant whose subject, target or schedule belongs to another site, to another organization or does not exist
- **THEN** the system responds with HTTP 400, the same response in all cases, with a problem details document that lists the invalid field

#### Scenario: Invalid grant
- **WHEN** a caller creates a deny grant with a validity that ends before it starts, an unknown effect or target type, or a maximum of uses
- **THEN** the system responds with HTTP 400 and a problem details document that lists the invalid fields

#### Scenario: List and delete grants
- **WHEN** a caller lists the grants of a site, filtered or not by subject, or deletes a manual grant
- **THEN** the system responds with HTTP 200 or 204, and a deleted grant stops applying to the next compilation and evaluation

#### Scenario: Manual allow grants before this change
- **WHEN** the database is migrated to this version
- **THEN** the manual allow grants no longer exist, and the deny grants and the grants from occupancy and reservation are kept

### Requirement: Grant coverage
The system SHALL consider that a grant to a space without entry points covers every access point on the access path to that space (the access points that give access to the space or to one of its ancestors), that a grant to a space with entry points covers only those of its entry points that are on that path, and that a grant to an access point covers only that access point.

#### Scenario: Grant to a unit
- **WHEN** a subject holds an allow grant from occupancy to unit 5B, whose access path has the main gate, the hall door of building A, the floor door and the unit door
- **THEN** the grant covers those four access points and no access point of building B

#### Scenario: Grant to an intermediate space
- **WHEN** a subject holds an allow grant from occupancy to building A
- **THEN** the grant covers the main gate and the hall door of building A, and not the floor door or the unit door

#### Scenario: Grant to an access point
- **WHEN** a subject holds a deny grant to the pool door
- **THEN** the grant covers only the pool door

#### Scenario: Grant with entry points
- **WHEN** a subject holds a grant of an authorization to parking 1 with the car gate and the gate of the car park as entry points, and the site also has a pedestrian entrance
- **THEN** the grant covers the car gate and the gate of the car park, the policy of the pedestrian entrance has no entry for that subject, and the subject is denied there with the reason of a missing grant

#### Scenario: New access point on the path
- **WHEN** an access point is added to a segment of the path of a space after an authorization to that space was created
- **THEN** the grant of the authorization does not cover the new access point

### Requirement: Grants to spaces that require reservation
The system SHALL reject authorizations to a space that requires reservation for everyone, or only for guests when the subject is not a member of any group of the site, and SHALL leave such allow grants, also to an ancestor of the space, out of the policy of the access points to that space. Grants with the origin `reservation` SHALL NOT be changed through the grant operations. Deny grants SHALL keep winning.

#### Scenario: Manual permit for everyone scope
- **WHEN** a caller creates an authorization to a space that requires reservation for everyone
- **THEN** the system responds with HTTP 400 and a stable error code

#### Scenario: Manual permit for a guest
- **WHEN** a caller creates an authorization to a space that requires reservation only for guests, for a subject who is not a member of any group
- **THEN** the system responds with HTTP 400 and a stable error code

#### Scenario: Manual permit for a member
- **WHEN** a caller creates an authorization to that space for a member of a group of the site
- **THEN** the authorization is created and opens the space through its entry points

#### Scenario: A grant to the whole site does not bypass the reservation
- **WHEN** a guest has an authorization to the root space of the site and no reservation
- **THEN** the guest is denied at the door of a space that requires reservation

#### Scenario: Manual operation on a reservation grant
- **WHEN** a caller deletes a grant with the origin `reservation` through the grant operations
- **THEN** the system responds with HTTP 400 and the grant is kept
