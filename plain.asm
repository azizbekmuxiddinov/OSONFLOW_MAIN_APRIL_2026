.MODEL SMALL
.STACK 100h

.DATA
    prompt   DB 'Enter n: $'
    msgRes   DB 0Dh,0Ah,'Sum = $'
    newline  DB 0Dh,0Ah,'$'

.CODE
MAIN PROC
    MOV AX, @DATA
    MOV DS, AX

    LEA DX, prompt
    MOV AH, 09h
    INT 21h

    XOR BX, BX
READ_NUM:
    MOV AH, 01h
    INT 21h
    CMP AL, 0Dh
    JE CALC
    SUB AL, '0'
    XOR AH, AH
    MOV CX, AX
    MOV AX, BX
    MOV DX, 10
    MUL DX
    ADD AX, CX
    MOV BX, AX
    JMP READ_NUM

CALC:
    XOR AX, AX
    MOV CX, BX
    JCXZ DISP_SUM
SUM_LOOP:
    ADD AX, CX
    LOOP SUM_LOOP

DISP_SUM:
    PUSH AX
    LEA DX, msgRes
    MOV AH, 09h
    INT 21h
    POP AX

    MOV BX, 10
    XOR CX, CX
SPLIT:
    XOR DX, DX
    DIV BX
    PUSH DX
    INC CX
    CMP AX, 0
    JNE SPLIT

DIGITS:
    POP DX
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    LOOP DIGITS

    LEA DX, newline
    MOV AH, 09h
    INT 21h

    MOV AH, 4Ch
    INT 21h
MAIN ENDP
END MAIN